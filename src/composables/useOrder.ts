// เหมือน useBook.ts (fetch entity เดียวตาม id ที่ reactive, ยกเลิก request เก่าเมื่อ id เปลี่ยน) —
// ต่างแค่ OrderModel ที่ดึงมาจะมี items (รายการสินค้าในออเดอร์) ติดมาด้วย เพราะ getOrder() เรียก
// endpoint /v1/orders/:id ที่ backend ตอบ order.withItemsResponse ไม่ใช่ order.response ธรรมดา (ดู
// orders.types.ts) — ดูคอมเมนต์เต็มๆ ที่ useBook.ts
import { shallowRef, toRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { getOrder } from '@/api/modules/orders/orders.api'
import type { OrderModel } from '@/api/modules/orders/orders.types'

export function useOrder (id: MaybeRefOrGetter<string | undefined>) {
  const order = shallowRef<OrderModel | null>(null)
  const loading = shallowRef(false)
  const error = shallowRef<unknown>(null)

  let controller: AbortController | null = null

  async function load (value: string) {
    controller?.abort()
    const current = new AbortController()
    controller = current

    loading.value = true
    error.value = null
    try {
      const result = await getOrder(value, { signal: current.signal })
      if (!current.signal.aborted) order.value = result
    } catch (err) {
      if (!current.signal.aborted) error.value = err
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  function fetchOrder () {
    const value = toValue(id)
    return value ? load(value) : Promise.resolve()
  }

  watch(toRef(id), (value, _previous, onCleanup) => {
    onCleanup(() => controller?.abort())
    order.value = null
    if (!value) {
      // id หาย: request เก่าถูก abort ไปแล้วข้างบน (และ finally ของมันจะไม่แตะ loading) จึงต้องรีเซ็ตสถานะเองทั้งหมด
      loading.value = false
      error.value = null
      return
    }
    load(value)
  }, { immediate: true })

  return { order, loading, error, fetchOrder }
}
