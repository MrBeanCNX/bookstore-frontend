// Composable "แม่แบบ" ของ list+search+pagination+CRUD ทั้งโปรเจกต์ — useAuthors.ts/useCustomers.ts
// เขียนตามโครงสร้างนี้เป๊ะๆ (แค่เปลี่ยนชื่อ entity) อ่านไฟล์นี้ไฟล์เดียวเข้าใจ pattern ของทั้ง 3 ได้เลย
// (useOrders.ts ต่างออกไปนิดหน่อยเพราะกรองด้วย status แทน search และไม่มี create/update/delete
// ในตัวมันเอง — ดูคอมเมนต์ในไฟล์นั้น)
//
// สำคัญ: แต่ละที่ที่เรียก useBooks() จะได้ state ของตัวเอง แยกจากกันเสมอ (ไม่ได้ share กันข้าม
// component แบบ Pinia store) — ถ้าอยากได้ state ที่ share กันจริงๆ (เช่น ตะกร้าสินค้า) ต้องใช้ Pinia
// store แทน (ดู stores/cart.ts)
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { getBooks, createBook as createBookApi, updateBook as updateBookApi, deleteBook as deleteBookApi } from '@/api/modules/books/books.api'
import type { BookModel, BookCreate, BookUpdate } from '@/api/modules/books/books.types'

// onError: ให้ page ส่ง callback มาจัดการ error ตอน "โหลดรายการ" (เช่น โชว์ snackbar) แทนที่แต่ละหน้าจะ
// เขียน watch(error) ซ้ำกันเอง — composable ยังเก็บ error ไว้ใน error ref ด้วยเสมอ
export function useBooks (options: { page?: Ref<number>, search?: Ref<string>, onError?: (error: unknown) => void } = {}) {
  // shallowRef: ทุกค่าถูก "แทนที่ทั้งก้อน" เสมอ ไม่มีใคร mutate field ข้างใน (ถ้า mutate เช่น
  // books.value[0].title = ... UI จะไม่อัปเดต ต้องแทนที่ .value ทั้งก้อน)
  const books = shallowRef<BookModel[]>([])
  const loading = shallowRef(false)
  const error = shallowRef<unknown>(null)
  const page = options.page ?? shallowRef(1)
  const search = options.search ?? shallowRef('')
  const totalPages = shallowRef(1)

  // ค่า search ที่ผู้ใช้พิมพ์จะไม่ยิง API ทันที รอ debounce 300ms ก่อน (ดู useDebounce.ts)
  const debouncedSearch = useDebounce(search, 300)

  // request ล่าสุดที่ยังรันอยู่ — เริ่มอันใหม่จะยกเลิกอันเก่าที่ชั้น axios และผลของอันที่ถูกยกเลิกจะไม่
  // เขียนทับ state (กันกรณี response หน้า 1 ที่ช้า กลับมาทับหน้า 2 ที่ใหม่กว่า)
  let controller: AbortController | null = null
  onScopeDispose(() => controller?.abort())

  // ดึงรายการหนังสือหน้าปัจจุบันตาม page/debouncedSearch — ไม่ throw (เก็บใน error แล้วเรียก onError)
  async function fetchBooks () {
    controller?.abort()
    const current = new AbortController()
    controller = current

    loading.value = true
    error.value = null
    try {
      const { items, pagination } = await getBooks({
        page: page.value,
        limit: 12,
        search: debouncedSearch.value || undefined
      }, { signal: current.signal })
      if (current.signal.aborted) return
      books.value = items
      totalPages.value = pagination.totalPages
    } catch (err) {
      if (current.signal.aborted) return
      error.value = err
      options.onError?.(err)
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  // ค้นหาคำใหม่ต้องกลับไปหน้า 1 เสมอ (ไม่งั้นอาจค้างอยู่หน้าที่ผลการค้นหาใหม่ไม่มีข้อมูลถึง)
  watch(debouncedSearch, () => {
    page.value = 1
  })
  // fetch ใหม่ทุกครั้งที่ page หรือ debouncedSearch เปลี่ยน — immediate: true ให้ fetch ครั้งแรกทันที
  watch([page, debouncedSearch], fetchBooks, { immediate: true })

  // 3 ฟังก์ชันด้านล่างคือส่วน "CRUD" — เรียก API แล้ว fetchBooks() ซ้ำเพื่อให้ list sync กับ backend
  // (แทนที่จะ mutate books.value เองด้วยมือ ซึ่งเสี่ยงหลุด sync กับ totalPages ที่ backend คำนวณจริง)
  async function createBook (payload: BookCreate) {
    await createBookApi(payload)
    await fetchBooks()
  }

  async function updateBook (id: string, payload: BookUpdate) {
    await updateBookApi(id, payload)
    await fetchBooks()
  }

  async function deleteBook (id: string) {
    await deleteBookApi(id)
    await fetchBooks()
  }

  return { books, loading, error, page, search, totalPages, createBook, updateBook, deleteBook }
}
