// เหมือน useBook.spec.ts แต่ข้อมูลตัวอย่างมี items[] ติดมาด้วย (จำลอง response จริงของ
// GET /v1/orders/:id ที่มีรายการสินค้าแนบมา — ดูคอมเมนต์ใน useOrder.ts)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useOrder } from '../useOrder'
import { getOrder } from '@/api/modules/orders/orders.api'
import type { OrderModel } from '@/api/modules/orders/orders.types'

vi.mock('@/api/modules/orders/orders.api', () => ({
  getOrder: vi.fn()
}))

const order: OrderModel = {
  id: 'order-1',
  customerId: 'customer-1',
  status: 'pending',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  items: [
    { id: 'item-1', bookId: 'book-1', orderId: 'order-1', quantity: 2, priceAtPurchase: 100 }
  ]
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches the order by id on init, including items', async () => {
    vi.mocked(getOrder).mockResolvedValue(order)

    const { order: result, loading, error } = useOrder('order-1')
    await flush()

    expect(getOrder).toHaveBeenCalledWith('order-1', { signal: expect.any(AbortSignal) })
    expect(result.value).toEqual(order)
    expect(result.value?.items).toHaveLength(1)
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getOrder).mockRejectedValue(new Error('not found'))

    const { order: result, loading, error } = useOrder('missing')
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(result.value).toBeNull()
    expect(loading.value).toBe(false)
  })

  it('fetchOrder can be called again to refetch', async () => {
    vi.mocked(getOrder).mockResolvedValue(order)

    const { fetchOrder } = useOrder('order-1')
    await flush()
    await fetchOrder()

    expect(getOrder).toHaveBeenCalledTimes(2)
  })
})
