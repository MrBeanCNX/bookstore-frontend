// ชั้นเรียก API ของโดเมน auth — ทุกฟังก์ชันเรียกผ่าน http (axios instance กลาง) + handleCall
// (จัดการ error กลาง) เป็น pattern เดียวกับทุก <domain>.api.ts ในโปรเจกต์
import { http, setAccessToken } from '@/api/client'
import { handleCall } from '@/api/handler'
import type { Customer } from '@/api/modules/customers/customers.types'
import { toAuthSessionModel } from './auth.mapper'
import type { RegisterPayload, LoginPayload, UpdateMePayload, ChangePasswordPayload, AuthSessionDto, AuthSessionModel } from './auth.types'

// สมัครสมาชิกใหม่ (public endpoint ไม่ต้อง login) — backend สร้าง customer ให้เป็น role "customer"
// เสมอ (ไม่มีทางสมัครแล้วได้ role admin เอง ต้องใช้ seed script ฝั่ง backend เท่านั้น)
export function register (payload: RegisterPayload, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('register', async () => {
    const { data } = await http.post<Customer>('/v1/auth/register', payload, { signal: opts?.signal })
    return data
  })
}

// login — ตัวเดียวในโมดูลนี้ที่มี side effect นอกเหนือจากเรียก API เฉยๆ: หลัง login สำเร็จจะเรียก
// setAccessToken() ให้ทันที เพื่อให้ request ถัดไปแนบ token ใหม่นี้ได้เลยโดยไม่ต้องให้ store
// (stores/auth.ts) เป็นคนตั้งเอง — refresh token (cookie) ฝั่ง backend ตั้งให้อัตโนมัติผ่าน
// Set-Cookie header ของ response นี้ (withCredentials: true ใน client.ts ทำให้ browser รับ cookie ได้)
export function login (payload: LoginPayload, opts?: { signal?: AbortSignal }): Promise<AuthSessionModel> {
  return handleCall('login', async () => {
    const { data } = await http.post<AuthSessionDto>('/v1/auth/login', payload, { signal: opts?.signal })
    const session = toAuthSessionModel(data)
    setAccessToken(session.accessToken)
    return session
  })
}

// logout — เรียก backend ให้ revoke session/ลบ refresh token cookี ทิ้ง (การเคลียร์ accessToken
// ฝั่ง client ทำใน stores/auth.ts logout() ไม่ใช่ในฟังก์ชันนี้ — ฟังก์ชันนี้แค่เรียก API เฉยๆ)
export function logout (opts?: { signal?: AbortSignal }): Promise<void> {
  return handleCall('logout', async () => {
    await http.post('/v1/auth/logout', undefined, { signal: opts?.signal })
  })
}

// ดึงข้อมูล profile ของผู้ใช้ที่ login อยู่ปัจจุบัน (ใช้ access token ที่แนบไปกับ request บอกว่าเป็นใคร)
// — เรียกตอน bootstrap() ของ stores/auth.ts หลัง refresh token สำเร็จ เพื่อรู้ว่า user คนนี้คือใคร
export function getMe (opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('getMe', async () => {
    const { data } = await http.get<Customer>('/v1/auth/me', { signal: opts?.signal })
    return data
  })
}

// แก้ไขโปรไฟล์ตัวเอง (name/phoneNumber เท่านั้น — ดู UpdateMePayload) ต่างจาก customers.api.ts
// updateCustomer() ตรงที่ endpoint นี้ไม่ต้องส่ง id (backend รู้เองจาก token ว่ากำลังแก้ของใคร)
// หมายเหตุ: ฟังก์ชันนี้มีอยู่ในชั้น API แล้ว แต่ยังไม่มีหน้า "แก้ไขโปรไฟล์ตัวเอง" ในแอปเรียกใช้จริง
export function updateMe (payload: UpdateMePayload, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('updateMe', async () => {
    const { data } = await http.patch<Customer>('/v1/auth/me', payload, { signal: opts?.signal })
    return data
  })
}

// เปลี่ยนรหัสผ่านตัวเอง (ต้องส่ง currentPassword มายืนยันตัวตนก่อน) — เหมือน updateMe ยังไม่มีหน้า
// UI เรียกใช้งานจริงในตอนนี้
export function changePassword (payload: ChangePasswordPayload, opts?: { signal?: AbortSignal }): Promise<void> {
  return handleCall('changePassword', async () => {
    await http.patch('/v1/auth/me/password', payload, { signal: opts?.signal })
  })
}
