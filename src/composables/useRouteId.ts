// คืน "getter" ของ route param (ค่าเริ่มต้นคือ :id) ที่ narrow type ให้เป็น string | undefined จริงๆ —
// ใช้ส่งต่อให้ composable ฝั่ง detail: useBook(useRouteId())
//
// ทำไมไม่เขียน `() => route.params.id as string` ตรงๆ: type ของ route.params.id คือ
// string | string[] (route แบบ repeatable param เช่น /files/:path+ จะได้ array) การ cast `as string`
// แค่บอก TypeScript ให้เชื่อโดยไม่มีอะไรตรวจจริง ที่นี่เช็คด้วย typeof ถ้าไม่ใช่ string (เป็น array
// หรือ param ถูกเคลียร์ตอนกำลังออกจากหน้า) จะได้ undefined ซึ่ง composable จะไม่ยิง request
//
// คืนเป็น getter (ไม่ใช่ค่า string) เพื่อรักษา reactivity — composable จึงรู้ตัวเมื่อ id เปลี่ยน
// (/books/1 -> /books/2 ที่ใช้ component เดิมซ้ำ) ต้องเรียก useRouteId() ใน setup ของ component เท่านั้น
// เพราะข้างในเรียก useRoute()
export function useRouteId (name = 'id') {
  const route = useRoute()
  return () => {
    const value = route.params[name]
    return typeof value === 'string' ? value : undefined
  }
}
