// ชั้นเรียก API ของโดเมน orders — ต่างจาก books/authors/customers ตรงที่ไม่มี updateOrder/deleteOrder
// แบบทั่วไป (ออเดอร์ "แก้ไข" ไม่ได้ตามใจ มีแต่ "เปลี่ยนสถานะ" กับ "ยกเลิก" เป็น endpoint เฉพาะทาง —
// สะท้อนกฎธุรกิจว่าออเดอร์ที่ยืนยันแล้วแก้ไขรายการสินค้าไม่ได้ ทำได้แค่เปลี่ยน flow สถานะ)
import { http } from '@/api/client'
import { handleCall } from '@/api/handler'
import type { PaginatedData } from '@/api/types'
import { toOrderModel } from './orders.mapper'
import type { OrderQuery, OrderCreate, OrderDto, OrderModel, OrderStatus } from './orders.types'

// รายการออเดอร์แบบแบ่งหน้า — ฝั่ง backend เป็นคนกรองเองว่าถ้าไม่ใช่แอดมินจะเห็นแค่ออเดอร์ของตัวเอง
// เท่านั้น (แอดมินเห็นของทุกคน) แอปฝั่งนี้เลยเรียก endpoint เดียวกันได้ทั้ง OrdersPage.vue (แอดมิน
// เห็นทุกออเดอร์) และถ้ามีหน้า "ออเดอร์ของฉัน" ในอนาคตก็เรียก endpoint เดียวกันนี้ได้เลย ไม่ต้องส่ง
// customerId เอง (ยกเว้นแอดมินอยากกรองดูของลูกค้าคนใดคนหนึ่งโดยเฉพาะ)
export function getOrders (params?: OrderQuery, opts?: { signal?: AbortSignal }): Promise<PaginatedData<OrderModel>> {
  return handleCall('getOrders', async () => {
    const { data } = await http.get<PaginatedData<OrderDto>>('/v1/orders', { params, signal: opts?.signal })
    return { items: data.items.map(toOrderModel), pagination: data.pagination }
  })
}

// ดึงออเดอร์เดียวพร้อมรายการสินค้า (items) — endpoint นี้คือ order.withItemsResponse ของ backend
// (ต่างจาก getOrders ที่ list ไม่มี items ติดมา) scope สิทธิ์เหมือน getOrders (เห็นแต่ของตัวเอง
// ยกเว้นเป็นแอดมิน)
export function getOrder (id: string, opts?: { signal?: AbortSignal }): Promise<OrderModel> {
  return handleCall('getOrder', async () => {
    const { data } = await http.get<OrderDto>(`/v1/orders/${id}`, { signal: opts?.signal })
    return toOrderModel(data)
  })
}

// สร้างออเดอร์ใหม่ (checkout) — ใครที่ login แล้วก็สั่งซื้อได้ ไม่ต้องเป็นแอดมิน backend ผูกออเดอร์
// เข้ากับ customerId ของ token เอง (ไม่ต้องส่ง customerId มาเอง) ดู stores/cart.ts checkout() ที่
// เรียกฟังก์ชันนี้
export function createOrder (payload: OrderCreate, opts?: { signal?: AbortSignal }): Promise<OrderModel> {
  return handleCall('createOrder', async () => {
    const { data } = await http.post<OrderDto>('/v1/orders', payload, { signal: opts?.signal })
    return toOrderModel(data)
  })
}

// เปลี่ยนสถานะออเดอร์ — endpoint เฉพาะแอดมิน (เช่น pending -> confirmed -> shipped -> delivered
// หรือแอดมินสั่งยกเลิกเองก็ผ่านทางนี้ได้เหมือนกัน ไม่ต้องผ่าน cancelOrder ด้านล่าง)
export function updateOrderStatus (id: string, status: OrderStatus, opts?: { signal?: AbortSignal }): Promise<OrderModel> {
  return handleCall('updateOrderStatus', async () => {
    const { data } = await http.patch<OrderDto>(`/v1/orders/${id}/status`, { status }, { signal: opts?.signal })
    return toOrderModel(data)
  })
}

// ยกเลิกออเดอร์ของตัวเอง (self-service) — endpoint นี้ backend อนุญาตแค่ตอนออเดอร์ยังเป็น "pending"
// เท่านั้น (ยืนยันแล้ว/จัดส่งแล้วยกเลิกเองไม่ได้ ต้องให้แอดมินจัดการผ่าน updateOrderStatus แทน) —
// ต่างจาก updateOrderStatus ตรงที่ endpoint นี้ backend รู้เองว่าเป็นออเดอร์ของ user คนที่เรียกอยู่แล้ว
// (ไม่ใช่แอดมินสั่งยกเลิกออเดอร์ของคนอื่น)
export function cancelOrder (id: string, opts?: { signal?: AbortSignal }): Promise<OrderModel> {
  return handleCall('cancelOrder', async () => {
    const { data } = await http.patch<OrderDto>(`/v1/orders/${id}/cancel`, undefined, { signal: opts?.signal })
    return toOrderModel(data)
  })
}
