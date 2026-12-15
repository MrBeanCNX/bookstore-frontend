// เทสต์ "แม่แบบ" ของ single-entity composable ทั้งโปรเจกต์ — useAuthor.spec.ts/useCustomer.spec.ts/
// useOrder.spec.ts เขียนตามโครงสร้างนี้ (3 เคสมาตรฐาน: fetch สำเร็จ, fetch ล้มเหลว, refetch ได้)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useBook } from '../useBook'
import { getBook } from '@/api/modules/books/books.api'
import type { BookModel } from '@/api/modules/books/books.types'

vi.mock('@/api/modules/books/books.api', () => ({
  getBook: vi.fn()
}))

const book: BookModel = {
  id: 'book-1',
  title: 'Some Title',
  price: 100,
  stock: 5,
  image: null,
  detail: null,
  authorId: 'author-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useBook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // useBook(id) เรียก fetchBook() ทันทีตอนสร้าง (ไม่ต้องรอ event ไหน) — เทสต์นี้ยืนยันว่า
  // id ที่ส่งเข้าไปถูกส่งต่อให้ getBook() ตรงๆ และผลลัพธ์ถูกเซ็ตเข้า book ref ให้ถูกต้อง
  it('fetches the book by id on init', async () => {
    vi.mocked(getBook).mockResolvedValue(book)

    const { book: result, loading, error } = useBook('book-1')
    await flush()

    expect(getBook).toHaveBeenCalledWith('book-1', { signal: expect.any(AbortSignal) })
    expect(result.value).toEqual(book)
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getBook).mockRejectedValue(new Error('not found'))

    const { book: result, loading, error } = useBook('missing')
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(result.value).toBeNull()
    expect(loading.value).toBe(false)
  })

  // ยืนยันว่า fetchBook ที่ composable expose ออกมาเรียกซ้ำได้จริง (ไม่ใช่แค่ทำงานตอน mount ครั้ง
  // เดียว) — ใช้จริงใน BookDetailPage.vue หลังแก้ไข/ลบสำเร็จเพื่อ refetch ข้อมูลล่าสุด
  it('fetchBook can be called again to refetch', async () => {
    vi.mocked(getBook).mockResolvedValue(book)

    const { fetchBook } = useBook('book-1')
    await flush()
    await fetchBook()

    expect(getBook).toHaveBeenCalledTimes(2)
  })

  // Vue Router ใช้ component เดิมซ้ำเมื่อ /books/1 -> /books/2 — composable ต้องตาม id ที่เปลี่ยนเอง
  it('refetches when the id ref changes', async () => {
    vi.mocked(getBook).mockResolvedValue(book)
    const id = ref<string | undefined>('book-1')

    useBook(id)
    await flush()
    id.value = 'book-2'
    await flush()

    expect(getBook).toHaveBeenNthCalledWith(1, 'book-1', { signal: expect.any(AbortSignal) })
    expect(getBook).toHaveBeenNthCalledWith(2, 'book-2', { signal: expect.any(AbortSignal) })
  })

  // ตอนออกจากหน้า detail route.params.id อาจเป็น undefined ก่อน component unmount — ห้ามยิง
  // request ไป /books/undefined
  it('does not fetch while the id is undefined', async () => {
    const id = ref<string | undefined>(undefined)

    useBook(id)
    await flush()

    expect(getBook).not.toHaveBeenCalled()
  })

  // response ของ id เก่าที่มาช้ากว่าต้องไม่เขียนทับข้อมูลของ id ปัจจุบัน
  it('ignores a stale response that resolves after the id changed', async () => {
    const other: BookModel = { ...book, id: 'book-2', title: 'Other Title' }
    let resolveFirst!: (value: BookModel) => void
    vi.mocked(getBook)
      .mockImplementationOnce(() => new Promise<BookModel>((resolve) => { resolveFirst = resolve }))
      .mockResolvedValueOnce(other)
    const id = ref<string | undefined>('book-1')

    const { book: result, loading } = useBook(id)
    id.value = 'book-2'
    await flush()
    resolveFirst(book)
    await flush()

    expect(result.value).toEqual(other)
    expect(loading.value).toBe(false)
  })

  // ไม่ใช่แค่ทิ้งผล — request ของ id เก่าต้องถูกยกเลิกจริงผ่าน AbortSignal ที่ส่งให้ getBook()
  it('aborts the previous request when the id changes', async () => {
    vi.mocked(getBook).mockResolvedValue(book)
    const id = ref<string | undefined>('book-1')

    useBook(id)
    const firstSignal = vi.mocked(getBook).mock.calls[0][1]!.signal!
    expect(firstSignal.aborted).toBe(false)

    id.value = 'book-2'
    await flush()

    expect(firstSignal.aborted).toBe(true)
  })
})
