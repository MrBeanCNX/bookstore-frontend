// เหมือน useBook.ts ทุกกระเบียดนิ้ว (fetch entity เดียวตาม id ที่ reactive, ยกเลิก request เก่าเมื่อ
// id เปลี่ยน, expose fetchAuthor ให้ refetch ได้) แค่เปลี่ยนจาก book -> author — ดูคอมเมนต์เต็มๆ ที่
// useBook.ts
import { shallowRef, toRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { getAuthor } from '@/api/modules/authors/authors.api'
import type { Author } from '@/api/modules/authors/authors.types'

export function useAuthor (id: MaybeRefOrGetter<string | undefined>) {
  const author = shallowRef<Author | null>(null)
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
      const result = await getAuthor(value, { signal: current.signal })
      if (!current.signal.aborted) author.value = result
    } catch (err) {
      if (!current.signal.aborted) error.value = err
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  function fetchAuthor () {
    const value = toValue(id)
    return value ? load(value) : Promise.resolve()
  }

  watch(toRef(id), (value, _previous, onCleanup) => {
    onCleanup(() => controller?.abort())
    author.value = null
    if (!value) {
      // id หาย: request เก่าถูก abort ไปแล้วข้างบน (และ finally ของมันจะไม่แตะ loading) จึงต้องรีเซ็ตสถานะเองทั้งหมด
      loading.value = false
      error.value = null
      return
    }
    load(value)
  }, { immediate: true })

  return { author, loading, error, fetchAuthor }
}
