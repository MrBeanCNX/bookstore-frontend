// ข้อกำหนดร่วมของ composable ฝั่ง detail (useBook / useAuthor / useCustomer / useOrder — useBook มี spec ของตัวเองเพิ่มด้วย):
// อ่าน id แบบ reactive, ไม่ยิงเมื่อ id ว่าง, ทิ้ง response เก่าที่มาช้า, ยกเลิก request เก่า, รีเซ็ตเมื่อ id ถูกล้าง และ refetch ได้
// ใช้ it.each วนเทสต์ชุดเดียวกันกับทั้ง 4 ตัว เพื่อให้ถ้าตัวใดตัวหนึ่งเขียนไม่ตรง pattern จะเห็นทันที
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useBook } from '../useBook'
import { useAuthor } from '../useAuthor'
import { useCustomer } from '../useCustomer'
import { useOrder } from '../useOrder'
import { getBook } from '@/api/modules/books/books.api'
import { getAuthor } from '@/api/modules/authors/authors.api'
import { getCustomer } from '@/api/modules/customers/customers.api'
import { getOrder } from '@/api/modules/orders/orders.api'

vi.mock('@/api/modules/books/books.api', () => ({ getBook: vi.fn() }))
vi.mock('@/api/modules/authors/authors.api', () => ({ getAuthor: vi.fn() }))
vi.mock('@/api/modules/customers/customers.api', () => ({ getCustomer: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ getOrder: vi.fn() }))

async function flush () {
  await nextTick()
  await nextTick()
}

// แต่ละแถว: ชื่อ, hook, ฟังก์ชัน API ที่ถูก mock, ชื่อ field ข้อมูล, ชื่อฟังก์ชัน refetch
// รับ mock แบบหลวม: spec นี้วนเทสต์ชุดเดียวกันกับ API 4 ตัวที่ signature ต่างกัน จึงไม่ผูกกับชนิดคืนค่าของแต่ละตัว
type LooseMock = Mock<(...args: any[]) => Promise<any>>
const loose = (fn: unknown) => fn as LooseMock

const cases = [
  { name: 'useBook', hook: useBook, api: loose(getBook), data: 'book', refetch: 'fetchBook' },
  { name: 'useAuthor', hook: useAuthor, api: loose(getAuthor), data: 'author', refetch: 'fetchAuthor' },
  { name: 'useCustomer', hook: useCustomer, api: loose(getCustomer), data: 'customer', refetch: 'fetchCustomer' },
  { name: 'useOrder', hook: useOrder, api: loose(getOrder), data: 'order', refetch: 'fetchOrder' }
] as const

// hook ทั้ง 4 รับ id แบบ MaybeRefOrGetter<string | undefined> และคืน { <data>, loading, error, <refetch> }
type Hook = (id: unknown) => Record<string, any>

describe.each(cases)('$name (detail composable contract)', ({ hook, api, data, refetch }) => {
  const use = hook as Hook
  const mockApi = api

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('starts with no data, not loading, no error', () => {
    const result = use(ref(undefined))

    expect(result[data].value).toBeNull()
    expect(result.loading.value).toBe(false)
    expect(result.error.value).toBeNull()
  })

  it('does not fetch while the id is undefined or empty', async () => {
    use(ref(undefined))
    use(ref(''))
    await flush()

    expect(api).not.toHaveBeenCalled()
  })

  it('accepts a plain value, a ref and a getter for the id', async () => {
    mockApi.mockResolvedValue({ id: 'x' })

    use('plain')
    use(ref('from-ref'))
    use(() => 'from-getter')
    await flush()

    expect(api.mock.calls.map(call => call[0])).toEqual(['plain', 'from-ref', 'from-getter'])
  })

  it('refetches when the id changes and shows the new entity', async () => {
    mockApi.mockResolvedValue({ id: 'first' })
    const id = ref<string | undefined>('first')
    const result = use(id)
    await flush()

    mockApi.mockResolvedValue({ id: 'second' })
    id.value = 'second'
    await flush()

    expect(api).toHaveBeenNthCalledWith(2, 'second', { signal: expect.any(AbortSignal) })
    expect(result[data].value).toEqual({ id: 'second' })
  })

  it('clears the previous entity when the id changes so stale data is never shown', async () => {
    mockApi.mockResolvedValue({ id: 'first' })
    const id = ref<string | undefined>('first')
    const result = use(id)
    await flush()
    expect(result[data].value).toEqual({ id: 'first' })

    api.mockImplementationOnce(() => new Promise(() => {}))
    id.value = 'second'
    await nextTick()

    expect(result[data].value).toBeNull()
    expect(result.loading.value).toBe(true)
  })

  it('ignores a stale response that resolves after the id changed', async () => {
    let resolveFirst!: (value: unknown) => void
    api.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
    api.mockImplementationOnce(async () => ({ id: 'second' }))
    const id = ref<string | undefined>('first')

    const result = use(id)
    id.value = 'second'
    await flush()
    resolveFirst({ id: 'first' })
    await flush()

    expect(result[data].value).toEqual({ id: 'second' })
    expect(result.loading.value).toBe(false)
  })

  it('aborts the in-flight request when the id changes', async () => {
    mockApi.mockResolvedValue({ id: 'x' })
    const id = ref<string | undefined>('first')

    use(id)
    const firstSignal = api.mock.calls[0][1]!.signal!
    expect(firstSignal.aborted).toBe(false)
    id.value = 'second'
    await flush()

    expect(firstSignal.aborted).toBe(true)
  })

  it('aborts the in-flight request when the owning scope is disposed (component unmount)', async () => {
    api.mockImplementationOnce(() => new Promise(() => {}))
    const scope = effectScope()
    scope.run(() => use(ref('first')))
    const signal = api.mock.calls[0][1]!.signal!

    scope.stop()

    expect(signal.aborted).toBe(true)
  })

  it('an aborted request does not set an error', async () => {
    // จำลอง axios จริง: request ที่ถูกยกเลิกจะ reject "หลังจาก" signal ถูก abort เท่านั้น
    api.mockImplementationOnce((_id: string, options?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      options!.signal!.addEventListener('abort', () => reject(new Error('canceled')))
    }))
    api.mockImplementationOnce(() => new Promise(() => {})) // request ใหม่ยังค้างอยู่ — error ต้องไม่ใช่ของตัวเก่า
    const id = ref<string | undefined>('first')

    const result = use(id)
    id.value = 'second'
    await flush()

    expect(result.error.value).toBeNull()
    expect(result.loading.value).toBe(true)
  })

  it('the refetch function reloads the current id without clearing the shown data first', async () => {
    mockApi.mockResolvedValue({ id: 'x', version: 1 })
    const result = use('x')
    await flush()

    let resolveSecond!: (value: unknown) => void
    api.mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve }))
    const pending = result[refetch]()
    expect(result[data].value).toEqual({ id: 'x', version: 1 })
    expect(result.loading.value).toBe(true)

    resolveSecond({ id: 'x', version: 2 })
    await pending

    expect(result[data].value).toEqual({ id: 'x', version: 2 })
    expect(result.loading.value).toBe(false)
  })

  it('the refetch function does nothing when there is no id', async () => {
    const result = use(ref(undefined))

    await result[refetch]()

    expect(api).not.toHaveBeenCalled()
  })

  it('a failed request stores the error and clears it on the next successful load', async () => {
    api.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    const id = ref<string | undefined>('first')
    const result = use(id)
    await flush()
    expect(result.error.value).toBeInstanceOf(Error)

    mockApi.mockResolvedValue({ id: 'second' })
    id.value = 'second'
    await flush()

    expect(result.error.value).toBeNull()
    expect(result[data].value).toEqual({ id: 'second' })
  })

  // id ถูกล้าง (undefined) ระหว่างโหลด: request เก่าถูก abort และ finally ของมันไม่แตะ loading — ต้องรีเซ็ตเอง
  // ไม่ใช่ค้าง loading=true ตลอดไป (แม้ปล่อย request เก่าให้จบทีหลัง ก็ต้องไม่ย้อนมาเขียนทับ)
  it('resets loading and data when the id is cleared while a request is in flight', async () => {
    let resolveFirst!: (value: unknown) => void
    api.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
    const id = ref<string | undefined>('x')
    const result = use(id)
    await flush()
    expect(result.loading.value).toBe(true)

    id.value = undefined
    await flush()
    expect(result.loading.value).toBe(false)
    expect(result.error.value).toBeNull()
    expect(result[data].value).toBeNull()

    resolveFirst({ id: 'x' })
    await flush()
    expect(result[data].value).toBeNull()
    expect(result.loading.value).toBe(false)
  })

  it('clears the loaded entity and any error when the id is cleared', async () => {
    mockApi.mockResolvedValue({ id: 'first' })
    const id = ref<string | undefined>('first')
    const result = use(id)
    await flush()
    expect(result[data].value).toEqual({ id: 'first' })

    id.value = undefined
    await flush()
    expect(result[data].value).toBeNull()
    expect(api).toHaveBeenCalledTimes(1)

    api.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    id.value = 'bad'
    await flush()
    expect(result.error.value).toBeInstanceOf(Error)

    id.value = undefined
    await flush()
    expect(result.error.value).toBeNull()
    expect(result.loading.value).toBe(false)
  })

  it('loads normally again after the id comes back from undefined', async () => {
    mockApi.mockResolvedValue({ id: 'first' })
    const id = ref<string | undefined>('first')
    const result = use(id)
    await flush()

    id.value = undefined
    await flush()
    mockApi.mockResolvedValue({ id: 'second' })
    id.value = 'second'
    await flush()

    expect(result[data].value).toEqual({ id: 'second' })
    expect(result.loading.value).toBe(false)
  })
})
