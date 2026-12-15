// แปลงรายการ route จริง (routes.ts) เป็นชุดที่ใช้ในเทสต์ได้: คงชื่อ/path/meta/redirect/โครงสร้าง children
// ตรงกับของจริงเป๊ะ แต่แทนที่ทุก component (lazy import ของหน้า/layout) ด้วย stub ที่ไม่ render อะไร —
// เทสต์ router/guard จึงตรวจกับ route configuration ของจริง โดยไม่ต้องโหลดและ compile .vue ทุกหน้า
// ถ้าเปลี่ยนชื่อ route หรือ meta ใน routes.ts เทสต์ที่อ้างอิงจะพังทันที (ไม่มี route จำลองซ้ำให้ลืมแก้)
import type { RouteRecordRaw } from 'vue-router'

const stub = { render: () => null }

export function stubRoutes (list: RouteRecordRaw[]): RouteRecordRaw[] {
  return list.map((route) => {
    const copy = { ...route } as Record<string, unknown>
    if ('component' in copy) copy.component = stub
    if (copy.children) copy.children = stubRoutes(copy.children as RouteRecordRaw[])
    return copy as unknown as RouteRecordRaw
  })
}
