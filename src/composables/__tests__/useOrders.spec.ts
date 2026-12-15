// คล้าย useBooks.spec.ts แต่ไม่มีเทสต์ CRUD (useOrders.ts เองไม่มี create/update/delete — ดู
// คอมเมนต์ใน useOrders.ts) และเทสต์ debounce เปลี่ยนเป็นเทสต์ "เปลี่ยน status filter" แทน
// "เปลี่ยนคำค้นหา" เพราะ order กรองด้วย status ไม่ใช่ search
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useOrders } from '../useOrders'
import { getOrders } from '@/api/modules/orders/orders.api'
import type { OrderModel } from '@/api/modules/orders/orders.types'

vi.mock('@/api/modules/orders/orders.api', () => ({
  getOrders: vi.fn()
}))

function makeOrder (overrides: Partial<OrderModel> = {}): OrderModel {
  return {
    id: 'order-1',
    customerId: 'customer-1',
    status: 'pending',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useOrders', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getOrders).mockResolvedValue({
      items: [makeOrder()],
      pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    })
  })

  it('fetches orders immediately and exposes list/pagination', async () => {
    const { orders, loading, totalPages } = useOrders()
    await flush()

    expect(getOrders).toHaveBeenCalledWith({ page: 1, limit: 10, status: undefined }, { signal: expect.any(AbortSignal) })
    expect(orders.value).toHaveLength(1)
    expect(totalPages.value).toBe(1)
    expect(loading.value).toBe(false)
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getOrders).mockRejectedValueOnce(new Error('network down'))

    const { error, loading, orders } = useOrders()
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(loading.value).toBe(false)
    expect(orders.value).toEqual([])
  })

  it('resets page to 1 when the status filter changes', async () => {
    vi.useFakeTimers()
    const { page, status } = useOrders()
    await vi.advanceTimersByTimeAsync(0)

    page.value = 2
    await vi.advanceTimersByTimeAsync(0)

    status.value = 'confirmed'
    await vi.advanceTimersByTimeAsync(0)

    expect(page.value).toBe(1)
    expect(getOrders).toHaveBeenLastCalledWith({ page: 1, limit: 10, status: 'confirmed' }, { signal: expect.any(AbortSignal) })
    vi.useRealTimers()
  })
})
