import type { components } from '@/api/generated/schema'

// query param ของ GET /v1/orders — ไม่มี "search" แบบ books/authors/customers เพราะ order ไม่มี field
// ที่ค้นหาด้วยข้อความได้ตรงๆ (มีแต่กรองด้วย status หรือ customerId แทน)
export type OrderQuery = components['schemas']['order.query']
export type OrderParams = components['schemas']['order.params']
// payload ตอนสร้างออเดอร์ — มีแค่ items[] (bookId+quantity) ไม่มี field ราคา เพราะ backend เป็นคน
// คำนวณราคา ณ เวลาสั่งซื้อเอง (priceAtPurchase) ไม่ให้ client ส่งราคามากำหนดเอง (กันโกงราคา)
export type OrderCreate = components['schemas']['order.create']
export type OrderUpdateStatus = components['schemas']['order.updateStatus']

// union ของสถานะออเดอร์ทั้งหมด (pending/confirmed/shipped/delivered/cancelled) — ดึงมาจาก field
// status ของ response โดยตรง ไม่ได้ hardcode union เองซ้ำ เผื่อ backend เพิ่ม/ลด status ในอนาคต
export type OrderStatus = components['schemas']['order.response']['data']['status']

// รูป item แต่ละแถวในออเดอร์ (ดึงมาจาก schema ของ "response ที่มี items" โดยเฉพาะ เพราะ order
// ธรรมดา (order.response) ไม่มี items ติดมาด้วย มีแต่ order.withItemsResponse เท่านั้นที่มี)
export type OrderItemDto = components['schemas']['order.withItemsResponse']['data']['items'][number]

// OrderDto รวม field ของทั้ง order ปกติ (order.response) และ items (optional) เข้าด้วยกันเป็น type
// เดียว เพราะ backend มี 2 endpoint ที่ตอบ shape ต่างกัน:
//   - GET /v1/orders (list)   -> ไม่มี items (ประหยัด payload เวลาต้องโชว์รายการเยอะๆ)
//   - GET /v1/orders/:id      -> มี items ติดมาด้วย (ดูรายละเอียดออเดอร์เดียว)
// การรวมเป็น type เดียวที่ items เป็น optional ทำให้ getOrders/getOrder ใช้ mapper (toOrderModel)
// ตัวเดียวกันได้ ไม่ต้องแยก type/mapper ตามแต่ว่ามาจาก endpoint ไหน
export type OrderDto = components['schemas']['order.response']['data'] & {
  items?: OrderItemDto[]
}

// priceAtPurchase เป็น numeric string จาก backend เหมือน price ของหนังสือ — ต้องแปลงเป็น number
// ก่อนใช้งาน (คำนวณ subtotal/total) เหตุผลเดียวกับ BookModel ใน books.types.ts
export type OrderItemModel = Omit<OrderItemDto, 'priceAtPurchase'> & { priceAtPurchase: number }

// รูปที่ใช้จริงในแอป — items (ถ้ามี) ผ่านการแปลง priceAtPurchase เป็น number แล้วทุกตัว
export type OrderModel = Omit<OrderDto, 'items'> & { items?: OrderItemModel[] }
