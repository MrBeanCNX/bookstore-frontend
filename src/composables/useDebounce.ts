// Composable กลาง ไม่ผูกกับโดเมนไหนเลย (generic <T>) รับค่าอะไรก็ได้ที่ "เปลี่ยนได้" (ref / getter / ค่าตรงๆ)
// คืน ref อีกตัวที่ค่าจะ "ตามหลัง" ต้นทางแบบหน่วงเวลา — ใช้กับช่อง search ของทุกหน้า list กัน component
// ยิง API ทุกครั้งที่ผู้ใช้พิมพ์ทีละตัวอักษร
import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

// ค่าเริ่มต้นของ debounced ref เท่ากับค่าปัจจุบันของ source ทันที (ไม่ต้องรอ debounce รอบแรก) —
// ทุกครั้งที่ source เปลี่ยนค่า จะรีเซ็ต timer ใหม่ แล้วรอ delay ms ก่อนค่อยอัปเดต ถ้า source เปลี่ยนถี่ๆ
// ภายใน delay debounced จะไม่อัปเดตจนกว่าผู้ใช้จะ "หยุดพิมพ์" นานพอ
// delay ก็รับ MaybeRefOrGetter ได้ และอ่านค่าตอนที่ source เปลี่ยนจริง
export function useDebounce<T> (source: MaybeRefOrGetter<T>, delay: MaybeRefOrGetter<number> = 300): Ref<T> {
  const debounced = shallowRef(toValue(source)) as Ref<T>
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  watch(() => toValue(source), (value) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => {
      debounced.value = value
    }, toValue(delay))
  })

  // ถ้า component ถูก unmount ระหว่างรอ timer ต้องยกเลิก ไม่งั้น callback จะวิ่งต่อหลังจากที่ไม่มีใครใช้แล้ว
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(timeoutId))

  return debounced
}
