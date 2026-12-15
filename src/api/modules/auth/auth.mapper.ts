import type { AuthSessionDto, AuthSessionModel } from './auth.types'

// แปลงรูปดิบจาก backend (มี field ชื่อ "profile") ให้เป็นรูปที่แอปใช้ (เปลี่ยนชื่อเป็น "user") —
// เป็นแค่ rename field ตรงๆ ไม่มี logic ซับซ้อน เพราะ backend ส่งข้อมูลมาครบแล้ว ไม่ต้องแปลงชนิดข้อมูล
// (ต่างจาก books.mapper.ts/orders.mapper.ts ที่ต้องแปลง string ราคาเป็น number ด้วย)
export function toAuthSessionModel (dto: AuthSessionDto): AuthSessionModel {
  return { user: dto.profile, accessToken: dto.accessToken }
}
