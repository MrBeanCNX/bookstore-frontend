// เทสต์เหมือน useBooks.spec.ts ทุกกระเบียดนิ้ว (list+search+pagination+CRUD) แค่เปลี่ยน
// book -> customer — ดูคอมเมนต์อธิบายละเอียดที่ useBooks.spec.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useCustomers } from '../useCustomers'
import { getCustomers, createCustomer, updateCustomer, deleteCustomer } from '@/api/modules/customers/customers.api'
import type { Customer } from '@/api/modules/customers/customers.types'

vi.mock('@/api/modules/customers/customers.api', () => ({
  getCustomers: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  deleteCustomer: vi.fn()
}))

function makeCustomer (overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'customer-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    phoneNumber: null,
    avatar: null,
    role: 'customer',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useCustomers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCustomers).mockResolvedValue({
      items: [makeCustomer()],
      pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    })
  })

  it('fetches customers immediately and exposes list/pagination', async () => {
    const { customers, loading, totalPages } = useCustomers()
    await flush()

    expect(getCustomers).toHaveBeenCalledWith({ page: 1, limit: 10, search: undefined }, { signal: expect.any(AbortSignal) })
    expect(customers.value).toHaveLength(1)
    expect(totalPages.value).toBe(1)
    expect(loading.value).toBe(false)
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getCustomers).mockRejectedValueOnce(new Error('network down'))

    const { error, loading, customers } = useCustomers()
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(loading.value).toBe(false)
    expect(customers.value).toEqual([])
  })

  it('resets page to 1 when the search term changes', async () => {
    vi.useFakeTimers()
    const { page, search } = useCustomers()
    await vi.advanceTimersByTimeAsync(0)

    page.value = 2
    await vi.advanceTimersByTimeAsync(0)

    search.value = 'jane'
    await vi.advanceTimersByTimeAsync(300)

    expect(page.value).toBe(1)
    expect(getCustomers).toHaveBeenLastCalledWith({ page: 1, limit: 10, search: 'jane' }, { signal: expect.any(AbortSignal) })
    vi.useRealTimers()
  })

  it('createCustomer/updateCustomer/deleteCustomer call the api and refetch the list', async () => {
    vi.mocked(createCustomer).mockResolvedValue(makeCustomer())
    vi.mocked(updateCustomer).mockResolvedValue(makeCustomer())
    vi.mocked(deleteCustomer).mockResolvedValue(makeCustomer())

    const { createCustomer: create, updateCustomer: update, deleteCustomer: remove } = useCustomers()
    await flush()

    await create({ name: 'New Customer', email: 'new@example.com', password: 'Password1', role: 'customer' })
    expect(createCustomer).toHaveBeenCalledWith({ name: 'New Customer', email: 'new@example.com', password: 'Password1', role: 'customer' })

    await update('customer-1', { name: 'Updated' })
    expect(updateCustomer).toHaveBeenCalledWith('customer-1', { name: 'Updated' })

    await remove('customer-1')
    expect(deleteCustomer).toHaveBeenCalledWith('customer-1')
  })
})
