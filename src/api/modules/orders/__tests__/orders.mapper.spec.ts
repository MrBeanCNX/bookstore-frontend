// เทสต์ pure function เหมือน books.mapper.spec.ts — แต่ toOrderModel มี 2 พฤติกรรมต้องตรวจ
// (ต่างจาก toBookModel ที่มีแค่ 1) เพราะ items เป็น optional field
import { describe, it, expect } from 'vitest'
import { toOrderModel } from '../orders.mapper'
import type { OrderDto } from '../orders.types'

describe('toOrderModel', () => {
  // กรณี order จาก list endpoint (ไม่มี items ติดมา) — ต้องไม่ error และ items ต้องยังเป็น
  // undefined เหมือนเดิม ไม่ใช่ [] เปล่าๆ (ความต่างนี้สำคัญ: undefined แปลว่า "ไม่ได้ขอข้อมูลนี้มา"
  // ส่วน [] แปลว่า "ขอมาแล้วแต่ไม่มีรายการสินค้าเลย" ซึ่งเป็นไปไม่ได้สำหรับออเดอร์จริง)
  it('passes through an order with no items unchanged', () => {
    const dto: OrderDto = {
      id: 'order-1',
      customerId: 'customer-1',
      status: 'pending',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }

    const model = toOrderModel(dto)

    expect(model.items).toBeUndefined()
    expect(model).toMatchObject({ id: 'order-1', status: 'pending' })
  })

  // กรณี order จาก detail endpoint (มี items ติดมา) — priceAtPurchase ของทุก item ต้องถูกแปลงจาก
  // string เป็น number เหตุผลเดียวกับ price ของ toBookModel
  it('coerces each item priceAtPurchase string into a number', () => {
    const dto: OrderDto = {
      id: 'order-1',
      customerId: 'customer-1',
      status: 'delivered',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      items: [
        { id: 'item-1', bookId: 'book-1', orderId: 'order-1', quantity: 2, priceAtPurchase: '199.50' }
      ]
    }

    const model = toOrderModel(dto)

    expect(model.items).toHaveLength(1)
    expect(model.items?.[0].priceAtPurchase).toBe(199.5)
    expect(typeof model.items?.[0].priceAtPurchase).toBe('number')
  })
})
