// เทสต์เหมือน useBook.spec.ts ทุกกระเบียดนิ้ว (fetch entity เดียว) แค่เปลี่ยน book -> customer —
// ดูคอมเมนต์อธิบายละเอียดที่ useBook.spec.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useCustomer } from '../useCustomer'
import { getCustomer } from '@/api/modules/customers/customers.api'
import type { Customer } from '@/api/modules/customers/customers.types'

vi.mock('@/api/modules/customers/customers.api', () => ({
  getCustomer: vi.fn()
}))

const customer: Customer = {
  id: 'customer-1',
  name: 'Jane Doe',
  email: 'jane@example.com',
  phoneNumber: null,
  avatar: null,
  role: 'customer',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useCustomer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches the customer by id on init', async () => {
    vi.mocked(getCustomer).mockResolvedValue(customer)

    const { customer: result, loading, error } = useCustomer('customer-1')
    await flush()

    expect(getCustomer).toHaveBeenCalledWith('customer-1', { signal: expect.any(AbortSignal) })
    expect(result.value).toEqual(customer)
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getCustomer).mockRejectedValue(new Error('not found'))

    const { customer: result, loading, error } = useCustomer('missing')
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(result.value).toBeNull()
    expect(loading.value).toBe(false)
  })

  it('fetchCustomer can be called again to refetch', async () => {
    vi.mocked(getCustomer).mockResolvedValue(customer)

    const { fetchCustomer } = useCustomer('customer-1')
    await flush()
    await fetchCustomer()

    expect(getCustomer).toHaveBeenCalledTimes(2)
  })
})
