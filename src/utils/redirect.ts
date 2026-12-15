import type { RouteLocationRaw } from 'vue-router'

// แปลงค่า ?redirect= ให้เป็นปลายทางที่ปลอดภัย — รับเฉพาะ path ภายในแอป (ขึ้นต้นด้วย "/" และไม่ใช่
// "//" หรือ "/\" ที่เบราว์เซอร์ตีความเป็น URL ข้ามโดเมน) กัน open redirect: คนร้ายส่งลิงก์
// /auth/login?redirect=https://evil.com มาให้เหยื่อ login แล้วถูกพาไปเว็บปลอม นอกนั้นกลับ Home
// ใช้ร่วมกันระหว่าง router guard (router/index.ts) กับหน้า login หลัง login สำเร็จ
export function resolveRedirect (redirect: unknown): RouteLocationRaw {
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/\\')) {
    return redirect
  }
  return { name: 'HomePage' }
}
