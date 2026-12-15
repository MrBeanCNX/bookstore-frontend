// Store สถานะผู้ใช้ที่ login อยู่ — เป็น "แหล่งความจริง" เดียวว่าตอนนี้ใครล็อกอินอยู่ (user) และมีสิทธิ์
// อะไรบ้าง (isAuthenticated/isAdmin) หน้า/component ไหนอยากรู้ role หรือเช็คว่า login อยู่ไหม
// ให้เรียก useAuthStore() แทนที่จะเก็บ state ซ้ำเอง
import { login as loginApi, register as registerApi, logout as logoutApi, getMe as getMeApi } from '@/api/modules/auth/auth.api'
import { refreshAccessToken, setAccessToken } from '@/api/client'
import type { RegisterPayload, LoginPayload } from '@/api/modules/auth/auth.types'
import type { Customer } from '@/api/modules/customers/customers.types'

export const useAuthStore = defineStore('auth', () => {
  // user เป็น null แปลว่ายังไม่ login (หรือ session หมดอายุ) — ใช้ Customer type เดียวกับโมดูล
  // customers เพราะ profile ผู้ใช้กับ customer คือ entity เดียวกันในระบบนี้ (ไม่มี user แยกจาก customer)
  const user = shallowRef<Customer | null>(null)

  // "รุ่นของ session" ฝั่ง store — เพิ่มทุกครั้งที่ login สำเร็จหรือ clearSession งาน async ที่เริ่มใน
  // รุ่นก่อน (bootstrap/fetchMe) ต้องเช็คว่ารุ่นยังเท่าเดิมหลังทุก await ก่อนเขียน user/cart ไม่ใช่ state
  // ของ UI จึงเป็นตัวแปรธรรมดา ไม่ต้อง reactive
  let generation = 0

  const isAuthenticated = computed(() => user.value !== null)
  // ใช้เช็คสิทธิ์ฝั่ง UI เท่านั้น (ซ่อน/โชว์ปุ่ม, ซ่อนเมนู) — ตัวบังคับสิทธิ์จริงอยู่ที่ backend
  // (requireAdmin) ต่อให้ isAdmin คำนวณผิดหรือถูก bypass ฝั่ง frontend ก็เรียก API ที่ต้องใช้สิทธิ์
  // แอดมินไม่ผ่านอยู่ดี
  const isAdmin = computed(() => user.value?.role === 'admin')

  // จุดเดียวที่เซ็ต user หลัง login/fetchMe — ผูกตะกร้า (persist ใน localStorage) กับ user id ด้วย
  // ถ้าตะกร้าที่ค้างอยู่เป็นของคนอื่น (เช่น ปิด browser โดยไม่ logout แล้วคนใหม่ login ต่อ) จะถูกล้างทิ้ง
  function setUser (next: Customer) {
    user.value = next
    useCartStore().claim(next.id)
  }

  // เรียก login API แล้วเก็บ user profile ที่ได้กลับมาไว้ใน state — ตัว access token เก็บแยกไว้ใน
  // src/api/client.ts (ผ่าน setAccessToken ที่ loginApi เรียกให้อัตโนมัติ) ไม่ได้เก็บในนี้
  async function login (payload: LoginPayload) {
    const session = await loginApi(payload)
    // login สำเร็จ = เริ่ม session ใหม่ — งาน bootstrap/fetchMe ของ session เก่าที่ยังค้างอยู่ต้องถูกทิ้ง
    generation++
    setUser(session.user)
  }

  // สมัครสมาชิกใหม่ — ตั้งใจไม่เซ็ต user.value หลังสมัคร เพราะ backend ไม่ auto-login ให้ (ต้อง
  // login เองอีกที) ฟังก์ชันนี้แค่ proxy เรียก API ตรงๆ
  function register (payload: RegisterPayload) {
    return registerApi(payload)
  }

  // ออกจากระบบ — เรียก logout API (revoke session ฝั่ง backend) แล้วเคลียร์ state ฝั่งเราเองด้วย
  // .catch(() => {}) กัน error จาก API (เช่น network หลุด) ไม่ให้ทำให้เคลียร์ local state ไม่สำเร็จ —
  // ถือว่า user ตั้งใจจะออกจากระบบ ต้อง logout ฝั่ง client ได้เสมอไม่ว่า backend จะตอบสำเร็จหรือไม่
  async function logout () {
    await logoutApi().catch(() => {})
    clearSession()
  }

  // เคลียร์ทุกอย่างที่ผูกกับตัวตนของผู้ใช้คนนี้ทิ้ง (user, access token, ตะกร้า) — เป็นจุดเดียวที่ทั้ง
  // logout() และ onAuthExpired() เรียกใช้ ตะกร้าต้องถูกล้างที่นี่ด้วย เพราะ cart store ใช้
  // persist: true (เก็บใน localStorage) ถ้าไม่ล้าง คนถัดไปที่ login บนเครื่องเดียวกันจะเห็นและ
  // checkout ตะกร้าของคนก่อนหน้าได้
  function clearSession () {
    generation++
    user.value = null
    setAccessToken(null)
    useCartStore().clear()
  }

  // ดึง profile ปัจจุบันจาก /auth/me มาอัปเดต state — ใช้ตอน bootstrap() หรือหลังแก้ไขโปรไฟล์ตัวเอง
  // ถ้า session เปลี่ยนระหว่างรอ response (login ใหม่/clearSession) ผลที่ได้เป็นของ session เก่า — ทิ้งเงียบๆ
  async function fetchMe () {
    const startedIn = generation
    const me = await getMeApi()
    if (startedIn !== generation) return
    setUser(me)
  }

  // เรียกครั้งเดียวตอนแอปเพิ่งโหลด (ดู router/index.ts) เพื่อ "กู้คืน" session จาก refresh token
  // cookie ที่ browser เก็บไว้ (ถ้ามี) — ลองขอ access token ใหม่ก่อน (refreshAccessToken) แล้วค่อยดึง
  // profile ถ้าขั้นตอนไหน fail (ไม่มี cookie หรือ cookie หมดอายุ) ให้ถือว่ายังไม่ login (user = null)
  // เงียบๆ ไม่โยน error ต่อ เพราะการ "ยังไม่ login ตอนเปิดแอป" เป็นเรื่องปกติ ไม่ใช่ error จริง
  // bootstrap อาจค้างนานกว่าที่ guard ยอมรอ (5 วินาที) จนผู้ใช้ login เป็นคนอื่นไปก่อน — ทั้งผลสำเร็จและ
  // ผล fail ของ bootstrap เก่าต้องไม่ไปแตะ session ใหม่ (ไม่ตั้ง user เป็นคนเก่า ไม่ล้าง user ของคนใหม่)
  async function bootstrap () {
    const startedIn = generation
    try {
      await refreshAccessToken()
      await fetchMe()
    } catch {
      if (startedIn === generation) user.value = null
    }
  }

  return { user, isAuthenticated, isAdmin, login, register, logout, clearSession, fetchMe, bootstrap }
})
