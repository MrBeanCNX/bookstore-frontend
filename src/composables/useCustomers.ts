// เหมือน useBooks.ts ทุกกระเบียดนิ้ว แค่เปลี่ยนจาก book -> customer และ limit ต่อหน้าเป็น 10 (ตาม default
// ของ backend) — ดูคอมเมนต์เต็มๆ ที่ useBooks.ts
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { getCustomers, createCustomer as createCustomerApi, updateCustomer as updateCustomerApi, deleteCustomer as deleteCustomerApi } from '@/api/modules/customers/customers.api'
import type { Customer, CustomerCreate, CustomerUpdate } from '@/api/modules/customers/customers.types'

// onError: ให้ page ส่ง callback มาจัดการ error ตอน "โหลดรายการ" (เช่น โชว์ snackbar) แทนที่แต่ละหน้าจะ
// เขียน watch(error) ซ้ำกันเอง — composable ยังเก็บ error ไว้ใน error ref ด้วยเสมอ
export function useCustomers (options: { page?: Ref<number>, search?: Ref<string>, onError?: (error: unknown) => void } = {}) {
  // shallowRef: ทุกค่าถูก "แทนที่ทั้งก้อน" เสมอ ไม่มีใคร mutate field ข้างใน (ถ้า mutate เช่น
  // customers.value[0].name = ... UI จะไม่อัปเดต ต้องแทนที่ .value ทั้งก้อน)
  const customers = shallowRef<Customer[]>([])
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

  // ดึงรายการ customer หน้าปัจจุบันตาม page/debouncedSearch — ไม่ throw (เก็บใน error แล้วเรียก onError)
  async function fetchCustomers () {
    controller?.abort()
    const current = new AbortController()
    controller = current

    loading.value = true
    error.value = null
    try {
      const { items, pagination } = await getCustomers({
        page: page.value,
        limit: 10,
        search: debouncedSearch.value || undefined
      }, { signal: current.signal })
      if (current.signal.aborted) return
      customers.value = items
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
  watch([page, debouncedSearch], fetchCustomers, { immediate: true })

  // 3 ฟังก์ชันด้านล่างคือส่วน "CRUD" — เรียก API แล้ว fetchCustomers() ซ้ำเพื่อให้ list sync กับ backend
  // (แทนที่จะ mutate customers.value เองด้วยมือ ซึ่งเสี่ยงหลุด sync กับ totalPages ที่ backend คำนวณจริง)
  async function createCustomer (payload: CustomerCreate) {
    await createCustomerApi(payload)
    await fetchCustomers()
  }

  async function updateCustomer (id: string, payload: CustomerUpdate) {
    await updateCustomerApi(id, payload)
    await fetchCustomers()
  }

  async function deleteCustomer (id: string) {
    await deleteCustomerApi(id)
    await fetchCustomers()
  }

  return { customers, loading, error, page, search, totalPages, createCustomer, updateCustomer, deleteCustomer }
}
