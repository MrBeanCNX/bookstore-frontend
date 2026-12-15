// Store กลางสำหรับ snackbar (toast แจ้งเตือนสั้นๆ) ของทั้งแอป — เหมือน confirmation.ts คือ
// <alert-snackbar> mount ครั้งเดียวใน App.vue แล้ว bind กับ state ในนี้ ใครอยากโชว์ข้อความสำเร็จ/
// ผิดพลาด ก็เรียก useSnackbarStore().calling(message, options) ได้เลย (หรือผ่าน handleError()
// ใน src/api/handler.ts ที่เรียกให้อัตโนมัติเวลา API error)
import { type Anchor, type Type, type Variant } from '@/types/global.types.ts'

// ตัวเลือกปรับแต่ง snackbar แต่ละครั้งที่เรียก — ทุกอันมี default อยู่แล้วถ้าไม่ส่งมา
export interface Option {
  type?:     Type
  color?:    string
  timeout?:  number
  location?: Anchor
  variant?:  Variant
  width?:    string | number
  height?:   string | number
  rounded?:  string | number
  image?:    string
  isIcon?:   boolean
}

export const useSnackbarStore = defineStore('snackbar', () => {
  // state
  const snackbar = shallowRef(false)
  const message = shallowRef<string>('')
  const color = shallowRef('white')
  const type = shallowRef<Type>('success')
  const timeout = shallowRef(2000)
  const location = shallowRef<Anchor>('top')
  const variant = shallowRef<Variant>('elevated')
  const width = shallowRef<string | number>('auto')
  const height = shallowRef<string | number>('auto')
  const rounded = shallowRef<string | number>('xl')
  const image = shallowRef<string>()
  const isIcon = shallowRef(false)

  // props ของ <alert-snackbar> ทั้งชุด (ยกเว้น v-model ที่ผูกกับ snackbar) — App.vue ใช้ v-bind ก้อนเดียว
  // แทนการไล่ผูกทีละ prop เพิ่ม option ใหม่ก็แก้ที่นี่ที่เดียว
  const bindings = computed(() => ({
    color: color.value,
    height: height.value,
    image: image.value,
    isIcon: isIcon.value,
    location: location.value,
    message: message.value,
    rounded: rounded.value,
    timeout: timeout.value,
    type: type.value,
    variant: variant.value,
    width: width.value
  }))

  // actions
  // แสดง snackbar ด้วยข้อความ msg — ทุกฟิลด์ที่ไม่ส่งมาใน option จะ reset กลับเป็นค่า default ของ
  // ตัวมันเอง (ไม่ใช่ค่าที่ค้างจากการเรียกครั้งก่อน) ดังนั้นเรียกซ้อนกันได้อย่างปลอดภัย ไม่มีค่าเก่ารั่วมา
  function calling (msg: string, option?: Option) {
    snackbar.value = true
    message.value = msg
    color.value = option?.color ?? 'white'
    timeout.value = option?.timeout ?? 2000
    location.value = option?.location ?? 'top'
    variant.value = option?.variant ?? 'elevated'
    type.value = option?.type ?? 'success'
    width.value = option?.width ?? 'auto'
    height.value = option?.height ?? 'auto'
    rounded.value = option?.rounded ?? 'xl'
    image.value = option?.image
    isIcon.value = option?.isIcon ?? false
  }
  // ปิด snackbar ด้วยมือ (เช่น กดปุ่มปิดใน AlertSnackbar.vue) — ปกติ snackbar ปิดเองตาม timeout
  // อยู่แล้ว ฟังก์ชันนี้ไว้ให้ผู้ใช้ปิดก่อนครบเวลาได้
  function close () {
    snackbar.value = false
  }

  return {
    type,
    snackbar,
    message,
    color,
    timeout,
    location,
    variant,
    width,
    height,
    rounded,
    image,
    isIcon,
    bindings,
    calling,
    close
  }
})
