// ทุก type ในนี้ derive มาจาก schema ที่ generate จาก OpenAPI ของ backend (schema.d.ts) ไม่มีการ
// เขียน type มือเปล่าเอง — ถ้า backend เปลี่ยน field ของ endpoint auth ตัว type ที่นี่จะ error ให้เห็น
// ทันทีตอน type-check แทนที่จะพังตอน runtime แบบเงียบๆ
import type { components } from '@/api/generated/schema'
import type { Customer } from '@/api/modules/customers/customers.types'

// request payload ของแต่ละ endpoint — ชื่อ type map ตรงกับชื่อ schema ฝั่ง backend (auth.register,
// auth.login, ...) เพื่อให้ตามหากันง่าย
export type RegisterPayload = components['schemas']['auth.register']
export type LoginPayload = components['schemas']['auth.login']
export type UpdateMePayload = components['schemas']['auth.updateMe']
export type ChangePasswordPayload = components['schemas']['auth.changePassword']

// รูปดิบของ response ตอน login สำเร็จ — มี profile (ข้อมูล customer) + accessToken รวมกันมาก้อนเดียว
export type AuthSessionDto = components['schemas']['auth.loginResponse']['data']

// รูปที่ใช้จริงในแอปหลัง map จาก AuthSessionDto (ผ่าน auth.mapper.ts) — เปลี่ยนชื่อ field "profile"
// เป็น "user" ให้สื่อความหมายตรงกับที่ stores/auth.ts ใช้เก็บ (user.value = session.user)
export interface AuthSessionModel {
  user: Customer
  accessToken: string
}
