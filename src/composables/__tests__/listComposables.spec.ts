// ข้อกำหนดร่วมของ composable ฝั่ง list ที่ spec เดี่ยวยังไม่ครอบคลุม: onError, response เก่าที่มาช้า, ยกเลิก
// request เมื่อ scope จบ, และ refetch เมื่อ page เปลี่ยน — วนกับ useAuthors / useCustomers / useOrders
// (useBooks มีเคสเหล่านี้ใน useBooks.spec.ts อยู่แล้ว)
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useAuthors } from '../useAuthors'
import { useCustomers } from '../useCustomers'
import { useOrders } from '../useOrders'
import { getAuthors } from '@/api/modules/authors/authors.api'
import { getCustomers } from '@/api/modules/customers/customers.api'
import { getOrders } from '@/api/modules/orders/orders.api'

vi.mock('@/api/modules/authors/authors.api', () => ({ getAuthors: vi.fn(), createAuthor: vi.fn(), updateAuthor: vi.fn(), deleteAuthor: vi.fn() }))
vi.mock('@/api/modules/customers/customers.api', () => ({ getCustomers: vi.fn(), createCustomer: vi.fn(), updateCustomer: vi.fn(), deleteCustomer: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ getOrders: vi.fn() }))

const pagination = { page: 1, limit: 12, totalItems: 1, totalPages: 5, hasNextPage: true, hasPrevPage: false }
const pageOf = (id: string) => ({ items: [{ id }], pagination })

async function flush () {
  await nextTick()
  await nextTick()
}

type LooseMock = Mock<(...args: any[]) => Promise<any>>
const loose = (fn: unknown) => fn as LooseMock

const cases = [
  { name: 'useAuthors', hook: useAuthors, api: loose(getAuthors), data: 'authors', limit: 12 },
  { name: 'useCustomers', hook: useCustomers, api: loose(getCustomers), data: 'customers', limit: 10 },
  { name: 'useOrders', hook: useOrders, api: loose(getOrders), data: 'orders', limit: 10 }
] as const

type Hook = (options?: { onError?: (error: unknown) => void }) => Record<string, any>

describe.each(cases)('$name (list composable contract)', ({ hook, api, data, limit }) => {
  const use = hook as Hook
  const mockApi = api

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it(`requests page 1 with limit ${limit} on creation`, async () => {
    mockApi.mockResolvedValue(pageOf('a'))
    use()
    await flush()

    expect(api).toHaveBeenCalledTimes(1)
    expect(api.mock.calls[0][0]).toMatchObject({ page: 1, limit })
  })

  it('exposes loading while the request is in flight', async () => {
    api.mockImplementationOnce(() => new Promise(() => {}))
    const result = use()
    await nextTick()

    expect(result.loading.value).toBe(true)
  })

  it('refetches the new page when page changes and exposes totalPages', async () => {
    mockApi.mockResolvedValue(pageOf('a'))
    const result = use()
    await flush()
    expect(result.totalPages.value).toBe(5)

    result.page.value = 3
    await flush()

    expect(api.mock.calls.at(-1)![0]).toMatchObject({ page: 3, limit })
  })

  it('calls onError with the error and also stores it in error', async () => {
    const failure = new Error('boom')
    api.mockImplementationOnce(() => Promise.reject(failure))
    const onError = vi.fn()

    const result = use({ onError })
    await flush()

    expect(onError).toHaveBeenCalledWith(failure)
    expect(result.error.value).toBe(failure)
    expect(result.loading.value).toBe(false)
  })

  it('works without an onError callback', async () => {
    api.mockImplementationOnce(() => Promise.reject(new Error('boom')))

    const result = use()
    await flush()

    expect(result.error.value).toBeInstanceOf(Error)
  })

  it('clears the previous error when the next request starts', async () => {
    api.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    const result = use()
    await flush()
    expect(result.error.value).not.toBeNull()

    mockApi.mockResolvedValue(pageOf('a'))
    result.page.value = 2
    await flush()

    expect(result.error.value).toBeNull()
  })

  it('ignores a stale response that resolves after a newer request', async () => {
    let resolveFirst!: (value: unknown) => void
    api.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
    api.mockImplementationOnce(async () => pageOf('newer'))

    const result = use()
    result.page.value = 2
    await flush()
    resolveFirst(pageOf('older'))
    await flush()

    expect(result[data].value).toEqual([{ id: 'newer' }])
    expect(result.loading.value).toBe(false)
  })

  it('aborts the older request when a newer one starts, without reporting it as an error', async () => {
    // จำลอง axios จริง: request ที่ถูกยกเลิกจะ reject "หลังจาก" signal ถูก abort เท่านั้น
    api.mockImplementationOnce((_params: unknown, options?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      options!.signal!.addEventListener('abort', () => reject(new Error('canceled')))
    }))
    api.mockImplementationOnce(async () => pageOf('newer'))
    const onError = vi.fn()

    const result = use({ onError })
    const firstSignal = api.mock.calls[0][1]!.signal!
    result.page.value = 2
    await flush()

    expect(firstSignal.aborted).toBe(true)
    expect(onError).not.toHaveBeenCalled()
    expect(result.error.value).toBeNull()
    expect(result[data].value).toEqual([{ id: 'newer' }])
  })

  it('aborts the in-flight request when the owning scope is disposed', async () => {
    api.mockImplementationOnce(() => new Promise(() => {}))
    const scope = effectScope()
    scope.run(() => use())
    const signal = api.mock.calls[0][1]!.signal!

    scope.stop()

    expect(signal.aborted).toBe(true)
  })
})
