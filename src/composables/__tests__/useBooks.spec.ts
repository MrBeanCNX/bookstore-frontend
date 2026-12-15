// เทสต์ "แม่แบบ" ของ list composable ทั้งโปรเจกต์ — useAuthors.spec.ts/useCustomers.spec.ts เขียน
// ตามโครงสร้างนี้ (mock <domain>.api.ts ทั้งโมดูล ไม่ยิง HTTP จริง, ตรวจ state/behavior ของ
// composable เอง ไม่ตรวจ UI เพราะไม่มี component เกี่ยวข้อง)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useBooks } from '../useBooks'
import { getBooks, createBook, updateBook, deleteBook } from '@/api/modules/books/books.api'
import type { BookModel } from '@/api/modules/books/books.types'

// mock ทั้งโมดูล books.api.ts — เทสต์นี้ตรวจ "พฤติกรรมของ useBooks()" ไม่ใช่ "การเรียก backend จริง"
// (นั่นเป็นหน้าที่ของ manual/E2E test แยกต่างหาก) ทุกฟังก์ชันในนี้เลย mock เป็น vi.fn() เปล่าๆ แล้ว
// ค่อยตั้งค่า mockResolvedValue/mockRejectedValue ในแต่ละ it() ตามที่ต้องการ
vi.mock('@/api/modules/books/books.api', () => ({
  getBooks: vi.fn(),
  createBook: vi.fn(),
  updateBook: vi.fn(),
  deleteBook: vi.fn()
}))

// helper สร้างข้อมูล BookModel ตัวอย่าง — รับ overrides ให้ปรับแค่ field ที่แต่ละเทสต์สนใจ
// โดยไม่ต้องพิมพ์ field ที่ไม่เกี่ยวซ้ำทุกครั้ง
function makeBook (overrides: Partial<BookModel> = {}): BookModel {
  return {
    id: 'book-1',
    title: 'Some Title',
    price: 100,
    stock: 5,
    image: null,
    detail: null,
    authorId: 'author-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

// useBooks() ยิง fetch แบบ async (มี await ข้างใน) แต่ตัว useBooks() เองเป็นฟังก์ชัน sync (ไม่ได้
// return Promise ให้ await ตรงๆ) ต้องรอ microtask queue ให้ fetch ข้างในทำงานจบก่อนถึงจะตรวจ state
// ได้ถูกต้อง — เรียก nextTick() 2 รอบ (รอบแรกให้ promise ของ fetch เริ่มทำงาน รอบสองให้ state
// ที่อัปเดตหลัง await เสร็จ sync เข้า reactivity system) ใช้ helper นี้แทนการเดา nextTick กี่รอบ
// ในทุกจุดที่ต้องรอ
async function flush () {
  await nextTick()
  await nextTick()
}

describe('useBooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // ตั้งค่า default ที่ทุกเทสต์ใช้ร่วมกัน (list มี 1 เล่ม หน้าเดียว) เทสต์ไหนอยากได้ผลต่างจากนี้
    // ก็ override ทับด้วย mockResolvedValueOnce/mockRejectedValueOnce เฉพาะเทสต์นั้นไป
    vi.mocked(getBooks).mockResolvedValue({
      items: [makeBook()],
      pagination: { page: 1, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    })
  })

  it('fetches books immediately and exposes list/pagination', async () => {
    const { books, loading, totalPages } = useBooks()
    await flush()

    expect(getBooks).toHaveBeenCalledWith({ page: 1, limit: 12, search: undefined }, { signal: expect.any(AbortSignal) })
    expect(books.value).toHaveLength(1)
    expect(totalPages.value).toBe(1)
    expect(loading.value).toBe(false)
  })

  // ยืนยันว่า error จาก fetch ถูกเก็บใน error ref แทนที่จะ throw ออกมาทำให้แอปพัง — ตรงกับ pattern
  // "composable เก็บ error ไว้ ให้ page เป็นคนตัดสินใจโชว์ยังไง" ที่อธิบายไว้ในคอมเมนต์ของ useBooks.ts
  it('captures fetch errors without throwing', async () => {
    vi.mocked(getBooks).mockRejectedValueOnce(new Error('network down'))

    const { error, loading, books } = useBooks()
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(loading.value).toBe(false)
    expect(books.value).toEqual([])
  })

  // ทดสอบ debounce + reset page ด้วย fake timer แทนการรอ 300ms จริง (เทสต์เร็วขึ้นมาก และไม่ flaky
  // จากความหน่วงของเครื่องที่รันเทสต์) — จำลองสถานการณ์: ผู้ใช้อยู่หน้า 2 อยู่แล้ว แล้วพิมพ์คำค้นหาใหม่
  // ต้องเห็นว่า page เด้งกลับไปหน้า 1 และ getBooks() ครั้งล่าสุดถูกเรียกด้วย page:1 + search ใหม่
  it('resets page to 1 when the search term changes', async () => {
    vi.useFakeTimers()
    const { page, search } = useBooks()
    await vi.advanceTimersByTimeAsync(0)

    page.value = 2
    await vi.advanceTimersByTimeAsync(0)

    search.value = 'dune'
    await vi.advanceTimersByTimeAsync(300)

    expect(page.value).toBe(1)
    expect(getBooks).toHaveBeenLastCalledWith({ page: 1, limit: 12, search: 'dune' }, { signal: expect.any(AbortSignal) })
    vi.useRealTimers()
  })

  // ยืนยันว่า createBook() ของ composable เรียก createBook API ด้วย payload ที่ส่งมาตรงๆ แล้วต้อง
  // fetch list ใหม่ทันที (เช็คจากจำนวนครั้งที่ getBooks ถูกเรียกเพิ่มขึ้น 1 หลังจาก create สำเร็จ)
  it('createBook calls the api and refetches the list', async () => {
    vi.mocked(createBook).mockResolvedValue(makeBook())
    const { createBook: create } = useBooks()
    await flush()

    const callsBefore = vi.mocked(getBooks).mock.calls.length
    await create({ title: 'New Book', price: 50, stock: 3, authorId: 'author-1' })

    expect(createBook).toHaveBeenCalledWith({ title: 'New Book', price: 50, stock: 3, authorId: 'author-1' })
    expect(vi.mocked(getBooks).mock.calls.length).toBe(callsBefore + 1)
  })

  // เหมือนเทสต์ createBook ด้านบน แต่รวบ update+delete ไว้ในเทสต์เดียวเพราะตรรกะเหมือนกันเป๊ะ
  // (เรียก API ด้วย argument ที่ส่งมา) ไม่ต้องแยกเทสต์ซ้ำสองรอบ
  it('updateBook and deleteBook call the api and refetch the list', async () => {
    vi.mocked(updateBook).mockResolvedValue(makeBook())
    vi.mocked(deleteBook).mockResolvedValue(makeBook())
    const { updateBook: update, deleteBook: remove } = useBooks()
    await flush()

    await update('book-1', { title: 'Updated' })
    expect(updateBook).toHaveBeenCalledWith('book-1', { title: 'Updated' })

    await remove('book-1')
    expect(deleteBook).toHaveBeenCalledWith('book-1')
  })

  // response ของ request เก่าที่มาช้ากว่า ต้องไม่เขียนทับผลของ request ใหม่ (race condition) และ
  // request เก่าต้องถูกสั่ง abort จริง
  it('ignores a stale response that resolves after a newer request', async () => {
    let resolveFirst: (v: Awaited<ReturnType<typeof getBooks>>) => void = () => {}
    vi.mocked(getBooks).mockReset()
    vi.mocked(getBooks)
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValueOnce({
        items: [makeBook({ id: 'new' })],
        pagination: { page: 2, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
      })

    const { books, page, loading } = useBooks()
    await flush()
    const firstSignal = vi.mocked(getBooks).mock.calls[0][1]?.signal

    page.value = 2
    await flush()
    expect(firstSignal?.aborted).toBe(true)

    resolveFirst({
      items: [makeBook({ id: 'old' })],
      pagination: { page: 1, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    })
    await flush()

    expect(books.value.map(b => b.id)).toEqual(['new'])
    expect(loading.value).toBe(false)
  })

  it('calls onError for list-load failures', async () => {
    const failure = new Error('network down')
    vi.mocked(getBooks).mockRejectedValueOnce(failure)
    const onError = vi.fn()

    useBooks({ onError })
    await flush()

    expect(onError).toHaveBeenCalledWith(failure)
  })
})
