import type { OrderDto, OrderModel } from './orders.types'

// แปลง OrderDto -> OrderModel — ถ้า dto.items ไม่มี (มาจาก endpoint list ที่ไม่แนบ items มา) ผลลัพธ์
// items ก็ยังเป็น undefined เหมือนเดิม (optional chaining ?. บน map) ถ้ามี items จะแปลง
// priceAtPurchase ของทุกแถวจาก string เป็น number ให้ครบ
export function toOrderModel (dto: OrderDto): OrderModel {
  return {
    ...dto,
    items: dto.items?.map(item => ({ ...item, priceAtPurchase: Number(item.priceAtPurchase) }))
  }
}
