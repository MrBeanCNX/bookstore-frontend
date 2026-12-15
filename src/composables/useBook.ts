// Composable "แม่แบบ" ของการดึงข้อมูล entity เดียว (ใช้กับหน้า detail) — useAuthor.ts/useOrder.ts/
// useCustomer.ts เขียนตามโครงสร้างนี้เป๊ะ (ไม่มี page/search เหมือน useBooks.ts เพราะ detail page
// ไม่มีแนวคิด list/pagination)
import { shallowRef, toRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { getBook } from '@/api/modules/books/books.api'
import type { BookModel } from '@/api/modules/books/books.types'

// รับ id เป็น "ค่าที่เปลี่ยนได้" (ref / getter / ค่าตรงๆ) แล้ว refetch เองทุกครั้งที่ id เปลี่ยน — จำเป็น
// เพราะ Vue Router จะ "ใช้ component ตัวเดิมซ้ำ" เมื่อวิ่งระหว่าง route เดียวกันที่ param ต่างกัน
// (/books/1 -> /books/2) ไม่ mount ใหม่ ถ้ารับ id เป็น string ตายตัวจะค้างข้อมูลของเล่มเก่า
// ใช้งาน: useBook(() => route.params.id as string) — ต้องเป็น getter ไม่ใช่ route.params.id ตรงๆ
// ไม่งั้นได้แค่ค่า ณ ตอนเรียกครั้งเดียวและ reactivity หาย
export function useBook (id: MaybeRefOrGetter<string | undefined>) {
  // shallowRef ทั้งหมด: ค่าที่ได้จาก API ถูก "แทนที่ทั้งก้อน" เสมอ (ไม่มีใคร mutate field ข้างใน) จึงไม่ต้อง
  // เสีย overhead ของ deep reactivity
  const book = shallowRef<BookModel | null>(null)
  const loading = shallowRef(false)
  const error = shallowRef<unknown>(null)

  // request ล่าสุดที่ยังรันอยู่ — เริ่ม request ใหม่ (เปลี่ยน id หรือ refetch) จะยกเลิกอันเก่าจริงๆ ที่ชั้น
  // axios (ผ่าน signal) และผลของอันที่ถูกยกเลิกจะไม่เขียนทับ state ปัจจุบัน
  let controller: AbortController | null = null

  async function load (value: string) {
    controller?.abort()
    const current = new AbortController()
    controller = current

    loading.value = true
    error.value = null
    try {
      const result = await getBook(value, { signal: current.signal })
      if (!current.signal.aborted) book.value = result
    } catch (err) {
      if (!current.signal.aborted) error.value = err
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  // ดึงข้อมูลหนังสือตาม id ปัจจุบัน — export ให้เรียกซ้ำได้ (fetchBook) เพื่อ refetch หลังแก้ไข/ลบ
  // สำเร็จ (ดู BookDetailPage.vue ที่เรียก fetchBook() อีกทีหลัง updateBook() ผ่าน) ไม่ล้าง book เดิม
  // ก่อนโหลด หน้าจะได้ไม่กระพริบเป็นว่าง
  function fetchBook () {
    const value = toValue(id)
    return value ? load(value) : Promise.resolve()
  }

  // immediate: true = ดึงทันทีตอนสร้าง และดึงใหม่ทุกครั้งที่ id เปลี่ยน — ล้าง book เดิมก่อนเพื่อไม่ให้
  // หน้าโชว์ข้อมูลเล่มก่อนหน้าค้างระหว่างโหลด ถ้า id หาย (undefined) เช่น ตอนกำลังออกจากหน้านี้ที่
  // route.params ถูกเคลียร์ก่อน component จะ unmount จะไม่ยิง request ไปที่ /books/undefined
  // onCleanup ทำงานตอน id เปลี่ยนรอบถัดไป หรือตอน component unmount — ยกเลิก request ที่ค้างอยู่
  watch(toRef(id), (value, _previous, onCleanup) => {
    onCleanup(() => controller?.abort())
    book.value = null
    if (!value) {
      // id หาย: request เก่าถูก abort ไปแล้วข้างบน (และ finally ของมันจะไม่แตะ loading) จึงต้องรีเซ็ตสถานะเองทั้งหมด
      loading.value = false
      error.value = null
      return
    }
    load(value)
  }, { immediate: true })

  return { book, loading, error, fetchBook }
}
