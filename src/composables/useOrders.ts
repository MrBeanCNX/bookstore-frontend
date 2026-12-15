// ต่างจาก useBooks.ts/useAuthors.ts/useCustomers.ts 2 จุดหลัก:
// 1. กรองด้วย "status" (dropdown เลือกสถานะ) แทนที่จะเป็น "search" (พิมพ์ค้นหาข้อความ) เพราะ
//    order.query ของ backend ไม่มีช่องค้นหาด้วยข้อความให้ — ไม่ต้อง debounce เพราะ status เป็น
//    dropdown เลือกค่า ไม่ใช่พิมพ์ทีละตัวอักษรแบบ search
// 2. ไม่มี create/update/delete ในตัวนี้ — การ "สร้างออเดอร์" อยู่ที่ stores/cart.ts (checkout flow
//    ต่างหาก) ส่วน "แก้ไข/ยกเลิก" ทำที่ OrderDetailPage.vue เรียก orders.api.ts ตรงๆ
// ส่วน abort request เก่า / shallowRef / onError ทำเหมือน useBooks.ts — ดูคอมเมนต์ที่นั่น
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { getOrders } from '@/api/modules/orders/orders.api'
import type { OrderModel, OrderStatus } from '@/api/modules/orders/orders.types'

export function useOrders (options: { page?: Ref<number>, status?: Ref<OrderStatus | undefined>, onError?: (error: unknown) => void } = {}) {
  const orders = shallowRef<OrderModel[]>([])
  const loading = shallowRef(false)
  const error = shallowRef<unknown>(null)
  const page = options.page ?? shallowRef(1)
  const status = options.status ?? shallowRef<OrderStatus | undefined>(undefined)
  const totalPages = shallowRef(1)

  let controller: AbortController | null = null
  onScopeDispose(() => controller?.abort())

  async function fetchOrders () {
    controller?.abort()
    const current = new AbortController()
    controller = current

    loading.value = true
    error.value = null
    try {
      const { items, pagination } = await getOrders({
        page: page.value,
        limit: 10,
        status: status.value
      }, { signal: current.signal })
      if (current.signal.aborted) return
      orders.value = items
      totalPages.value = pagination.totalPages
    } catch (err) {
      if (current.signal.aborted) return
      error.value = err
      options.onError?.(err)
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  // เปลี่ยน filter สถานะต้องกลับไปหน้า 1 เสมอ เหตุผลเดียวกับ search ใน useBooks.ts
  watch(status, () => {
    page.value = 1
  })
  watch([page, status], fetchOrders, { immediate: true })

  return { orders, loading, error, page, status, totalPages }
}
