// axios instance กลางตัวเดียวของทั้งแอป (baseURL, interceptor, token management ทั้งหมด) —
// ทุกโมดูล <domain>.api.ts import { http } from ที่นี่ ห้ามเรียก axios ตรงๆ ที่ไหนอื่นนอกจากไฟล์นี้
import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios'

// เพิ่ม flag ภายในให้ request config เพื่อกันการ retry/refresh วนซ้ำไม่จบ (ดูใน response
// interceptor ด้านล่าง) — เป็น type เสริมของ axios ไม่ใช่อะไรที่ axios รู้จักเอง
type RefreshableConfig = InternalAxiosRequestConfig & { _retry?: boolean, _isRefreshRequest?: boolean }

// เก็บ access token ไว้ใน memory (module-level variable) ไม่เก็บใน localStorage/sessionStorage
// เพื่อความปลอดภัย (กัน XSS ขโมย token จาก storage ได้ง่ายๆ) — token จะหายไปตอน refresh หน้าเว็บ
// ซึ่งเป็นเหตุผลที่ต้องมี bootstrap()/refreshAccessToken() มากู้คืนใหม่ทุกครั้งที่แอปโหลด
// (ดู stores/auth.ts bootstrap() ที่เรียกตอน router guard ครั้งแรก)
let accessToken: string | null = null
let authExpiredHandler: (() => void) | null = null
let refreshPromise: Promise<string> | null = null
// นับ "รุ่นของ session" — เพิ่มทุกครั้งที่ login/clear ตั้ง token ใหม่ ใช้กัน refresh ที่เริ่มตั้งแต่ session
// เก่า (response กลับมาช้ากว่าการ login เป็นคนใหม่) ไม่ให้เขียนทับ token ของ session ปัจจุบัน
let sessionEpoch = 0

// refresh ถูกทิ้งเพราะ session เปลี่ยนไประหว่างรอ response (มี login/clear เกิดขึ้นแล้ว) — ไม่ใช่ความ
// ล้มเหลวของ refresh token จึงต้องไม่ถูกตีความว่า session หมดอายุ (ดู runRefresh)
export class StaleSessionError extends Error {
  constructor () {
    super('Session changed while a token refresh was in flight')
    this.name = 'StaleSessionError'
  }
}

// baseURL ประกอบจาก 2 env var เท่านั้น (domain + prefix) ไม่รวม API version (v1) เพราะ version
// เป็นเรื่องต่อ endpoint ไม่ใช่ค่าคงที่ทั้งแอป — แต่ละ <domain>.api.ts จึงต้องเขียน /v1/... เองใน path
// ไม่มี fallback ไป localhost โดยตั้งใจ — ถ้า env หาย (เช่น build prod โดยลืมตั้ง .env.prod) ต้อง fail ทันที
// ดีกว่ายิง request ไป localhost เงียบๆ
if (!import.meta.env.VITE_API_DOMAIN || !import.meta.env.VITE_API_PREFIX) {
  throw new Error('Missing VITE_API_DOMAIN or VITE_API_PREFIX — set them in the .env.<mode> file for this Vite mode')
}
const BASE_URL = `${import.meta.env.VITE_API_DOMAIN}/${import.meta.env.VITE_API_PREFIX}`

export function getAccessToken (): string | null {
  return accessToken
}

// ตั้ง/ล้าง token "จากเจ้าของ session" (login สำเร็จ หรือ clearSession) — การเรียกฟังก์ชันนี้คือการเริ่ม
// session ใหม่ จึงเพิ่ม sessionEpoch เพื่อให้ refresh ที่ยังค้างอยู่ของ session เก่ารู้ตัวว่าตัวเองหมดอายุ
// แล้ว (ดู refreshAccessToken) — ผลของ refresh เองตั้ง token ผ่านตัวแปร accessToken ตรงๆ ไม่ผ่านที่นี่
export function setAccessToken (token: string | null): void {
  accessToken = token
  sessionEpoch++
}

// ให้ที่อื่น (stores/auth.ts) "สมัคร" callback ที่จะถูกเรียกตอน refresh token ใช้ไม่ได้แล้วจริงๆ
// (ดู runRefresh()/response interceptor ด้านล่าง) — เก็บ handler ไว้แค่ตัวเดียว (ไม่ใช่ array ของ
// listener หลายตัว) เพราะในแอปนี้มีแค่จุดเดียวที่ต้องรู้เรื่องนี้ (stores/auth.ts)
export function onAuthExpired (handler: () => void): void {
  authExpiredHandler = handler
}

// เช็คว่า value เป็น plain object จริงๆ (ไม่ใช่ array, Date, class instance อื่นๆ) — ใช้กรองก่อน
// unwrap response.data ใน interceptor ด้านล่าง กัน error ถ้า response.data ดันเป็น array/primitive
function isPlainObject (value: unknown): value is Record<string, unknown> {
  if (Object.prototype.toString.call(value) !== '[object Object]') return false
  const proto = Object.getPrototypeOf(value)
  return proto === null || proto === Object.prototype
}

// ขอ access token ใหม่จาก refresh token (เก็บเป็น httpOnly cookie ฝั่ง backend เราไม่เห็นค่ามันเอง
// ส่งไปกับ request อัตโนมัติเพราะ withCredentials: true) — ตั้ง _isRefreshRequest ไว้กันไม่ให้
// request นี้เองโดน response interceptor จับไป retry refresh ซ้อนตัวเอง (ดู response interceptor)
// ถ้ามี login/clear เกิดขึ้นระหว่างรอ response (sessionEpoch เปลี่ยน) จะไม่เขียน token และ throw
// StaleSessionError — ไม่งั้น token ของ session เก่าจะทับ token ของคนที่เพิ่ง login
export async function refreshAccessToken (): Promise<string> {
  const epoch = sessionEpoch
  const response = await http.post('/v1/auth/refresh', undefined, { _isRefreshRequest: true } as RefreshableConfig)
  const token = (response.data as { accessToken?: string } | undefined)?.accessToken
  // backend ตอบ 200 แต่ไม่มี token — ถือว่า refresh ล้มเหลว ไม่ใช่ตั้ง token เป็น undefined แล้วเข้าใจว่ายังมี session
  if (!token) throw new Error('Refresh response had no accessToken')
  if (epoch !== sessionEpoch) throw new StaleSessionError()
  accessToken = token
  return token
}

// เรียก refreshAccessToken() แล้วดักกรณี refresh ไม่สำเร็จ (refresh token หมดอายุ/ไม่ถูกต้อง) —
// ถ้า fail ให้เคลียร์ token ทิ้งแล้วเรียก authExpiredHandler (เด้งไปหน้า login) ก่อน throw ต่อ
// ยกเว้นกรณี session เปลี่ยนไปแล้วระหว่างรอ (stale): ความล้มเหลวเป็นของ session เก่า ห้ามไปล้าง/เด้ง
// session ใหม่ของคนที่เพิ่ง login
async function runRefresh (): Promise<string> {
  const epoch = sessionEpoch
  try {
    return await refreshAccessToken()
  } catch (error) {
    if (epoch === sessionEpoch) {
      setAccessToken(null)
      authExpiredHandler?.()
    }
    throw error
  }
}

// instance กลางตัวเดียว — withCredentials: true จำเป็นเพราะ refresh token cookie (httpOnly, ตั้งค่า
// จากฝั่ง backend) ต้องถูกส่งไป/รับมาข้าม request ได้ ถ้าปิดตัวนี้ /v1/auth/refresh จะใช้งานไม่ได้
export const http = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
  // เขียน query string serializer เองแทนใช้ default ของ axios เพราะต้องการควบคุม 2 เรื่อง:
  // 1. ค่าที่เป็น undefined/null (เช่น filter ที่ผู้ใช้ไม่ได้เลือก) จะถูกข้ามไปเลย ไม่ต่อท้าย URL เป็น
  //    "?status=undefined" ซึ่ง backend อาจ parse ผิดเป็น string "undefined" จริงๆ
  // 2. ค่าที่เป็น array (เผื่ออนาคตมี filter หลายค่า) จะถูกแตกเป็นหลาย key ซ้ำกัน (key=a&key=b)
  //    ตามรูปแบบที่ query string มาตรฐานทั่วไปใช้ ไม่ใช่ "key[]=a&key[]=b" แบบ some library อื่น
  paramsSerializer: {
    serialize: (params: Record<string, unknown>) => {
      const search = new URLSearchParams()
      const append = (key: string, value: unknown) => {
        if (value === undefined || value === null) return
        search.append(key, String(value))
      }
      for (const [key, value] of Object.entries(params)) {
        if (Array.isArray(value)) value.forEach(item => append(key, item))
        else append(key, value)
      }
      return search.toString()
    }
  }
})

// request interceptor: แนบ access token (จาก memory, getAccessToken()) เป็น Bearer token ให้ทุก
// request อัตโนมัติ ถ้ายังไม่มี token (ยังไม่ login) ก็ไม่แนบ header นี้เลย
http.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  // response สำเร็จ: แกะ envelope ของ backend ออก — backend ห่อทุก response เป็น
  // { data, messageEn, messageTh, status } (ดู ApiEnvelope ใน api/types.ts) interceptor นี้ทำให้
  // response.data ที่ .api.ts เห็นคือ payload จริงๆ ข้างใน .data เลย ไม่ต้องแกะ .data.data เองทุกที่
  (response) => {
    if (isPlainObject(response.data) && 'data' in response.data) {
      response.data = response.data.data
    }
    return response
  },
  // response ผิดพลาด: ตรงนี้คือ logic auto-refresh token เมื่อโดน 401 —
  // เงื่อนไขที่จะ "ไม่" ลอง refresh (reject error ตรงๆ ไปเลย) มีทั้งหมด 5 กรณี:
  //   - ไม่ใช่ error จาก axios/ไม่มี response/config เลย (เช่น network error ที่ยิงไปไม่ถึง server)
  //   - status ไม่ใช่ 401 (error อื่นๆ เช่น 403/404/500 ไม่เกี่ยวกับ token หมดอายุ)
  //   - request นี้เคย retry มาแล้วรอบหนึ่ง (_retry) กัน loop ไม่จบถ้า refresh แล้วยัง 401 อีก
  //   - request นี้คือตัว refresh เอง (_isRefreshRequest) กัน refresh ไป trigger refresh ตัวเอง
  //   - request เป็น login/register (isAuthEndpoint) เพราะ 401 ตรงนี้แปลว่ารหัสผ่านผิด ไม่ใช่
  //     token หมดอายุ ไม่ควรพยายาม refresh
  //   - ยังไม่มี session อยู่เลย (hasSession false) แปลว่ายังไม่เคย login มาก่อน ไม่มี token ให้ refresh
  // ถ้าผ่านทุกเงื่อนไขแล้ว (คือ "น่าจะเป็น token หมดอายุจริง") จะลอง refresh หนึ่งครั้ง:
  //   - ใช้ refreshPromise แชร์กันระหว่าง request ที่โดน 401 พร้อมกันหลายตัว (เช่น 3 request ยิงพร้อม
  //     กันแล้วโดน 401 พร้อมกัน) จะ refresh แค่ครั้งเดียว ไม่ยิง /v1/auth/refresh ซ้ำ 3 รอบ
  //   - refresh สำเร็จ: แนบ token ใหม่ใส่ request เดิม (original) แล้วยิงซ้ำอีกที (return http(original))
  //   - refresh ไม่สำเร็จ: reject error เดิมกลับไป (runRefresh() ข้างบนจัดการเรื่อง auth expired
  //     handler ให้แล้ว)
  async (error) => {
    if (!isAxiosError(error) || !error.response || !error.config) return Promise.reject(error)

    const original = error.config as RefreshableConfig
    const url = original.url ?? ''
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register')
    const hasSession = getAccessToken() !== null

    if (error.response.status !== 401 || original._retry || original._isRefreshRequest || isAuthEndpoint || !hasSession) {
      return Promise.reject(error)
    }
    original._retry = true

    try {
      if (!refreshPromise) {
        refreshPromise = runRefresh().finally(() => { refreshPromise = null })
      }
      const token = await refreshPromise
      original.headers.Authorization = `Bearer ${token}`
      return http(original)
    } catch {
      return Promise.reject(error)
    }
  }
)
