// Store กลางสำหรับ confirmation dialog ของทั้งแอป — ComponentDialog (ConfirmationDialog.vue) mount
// อยู่ครั้งเดียวใน App.vue แล้ว bind กับ state ในนี้ทั้งหมด หน้าไหนอยากถามยืนยันก่อนลบ/ยกเลิกอะไร
// ก็เรียก useConfirmationStore().calling({...}) ได้เลย ไม่ต้องประกาศ dialog ของตัวเอง

// ข้อมูลที่ต้องส่งเข้ามาทุกครั้งที่เรียก calling() — name เป็นแค่ตัวระบุภายใน (ไม่โชว์บนหน้าจอ),
// title/description คือข้อความที่ผู้ใช้เห็นจริง, image คือชื่อไฟล์ (ไม่รวมนามสกุล) ใน src/assets/images/
interface Message {
  name:         string
  title:        string
  image:        string
  description?: string
}
// ตัวเลือกเสริม ปรับแต่งปุ่ม/ขนาด/timeout ของ dialog แต่ละครั้งที่เรียก
interface Option {
  timeout?:             number
  nameConfirmBtn?:      string
  nameCancelBtn?:       string
  width?:               string | number
  height?:              string | number
  maxWidth?:            string | number
  maxHeight?:           string | number
  // true = title/description เป็น HTML string (ผ่าน DOMPurify sanitize ใน ConfirmationDialog.vue)
  // ใช้ตอนอยากทำตัวหนาบางส่วนของข้อความ เช่น ชื่อหนังสือที่จะลบ
  isCustomTitle?:       boolean
  isCustomDescription?: boolean
}

export const useConfirmationStore = defineStore('confirmation', () => {
  // state
  const alert = shallowRef(false)
  const name = shallowRef('')
  const title = shallowRef('')
  const description = shallowRef<string | undefined>()
  const image = shallowRef('')
  const timeout = shallowRef(0)
  const nameConfirmBtn = shallowRef()
  const nameCancelBtn = shallowRef()
  const width = shallowRef()
  const height = shallowRef()
  const maxWidth = shallowRef()
  const maxHeight = shallowRef()
  const isCustomTitle = shallowRef(false)
  const isCustomDescription = shallowRef(false)

  let _resolve: ((value: boolean) => void) | null = null
  let timeoutID: ReturnType<typeof setTimeout> | null = null
  let clearID: ReturnType<typeof setTimeout> | null = null

  // props ของ <confirmation-dialog> ทั้งชุด — App.vue ใช้ v-bind ก้อนเดียวแทนการไล่ผูกทีละ prop
  const bindings = computed(() => ({
    name: name.value,
    title: title.value,
    description: description.value,
    image: image.value,
    nameConfirmBtn: nameConfirmBtn.value,
    nameCancelBtn: nameCancelBtn.value,
    width: width.value,
    height: height.value,
    maxWidth: maxWidth.value,
    maxHeight: maxHeight.value,
    isCustomTitle: isCustomTitle.value,
    isCustomDescription: isCustomDescription.value
  }))

  // actions
  // เรียกจากหน้าไหนก็ได้เมื่ออยากถามยืนยันก่อนทำอะไร — เซ็ต state ให้ ConfirmationDialog.vue โชว์
  // ตัว dialog ขึ้นมา แล้วคืน Promise<boolean> ที่จะ resolve เป็น true ถ้าผู้ใช้กด "ยืนยัน"
  // หรือ false ถ้ากด "ยกเลิก"/ปิด/timeout — ใช้แบบ `const ok = await confirmationStore.calling({...})`
  function calling (message: Message, option?: Option) {
    clearClearID()

    // A previous calling() is still awaiting a response (e.g. called again before the user
    // acted on the first one) — settle it as cancelled instead of silently abandoning that
    // Promise forever.
    if (_resolve) {
      _resolve(false)
      _resolve = null
    }

    alert.value = true
    name.value = message.name
    title.value = message.title
    description.value = message.description
    timeout.value = option?.timeout ?? 0
    image.value = message?.image ?? ''
    nameConfirmBtn.value = option?.nameConfirmBtn
    nameCancelBtn.value = option?.nameCancelBtn
    width.value = option?.width
    height.value = option?.height
    maxWidth.value = option?.maxWidth
    maxHeight.value = option?.maxHeight
    isCustomTitle.value = option?.isCustomTitle ?? false
    isCustomDescription.value = option?.isCustomDescription ?? false

    clearTimeoutID()
    if (timeout.value > 0) {
      timeoutID = setTimeout(() => {
        close()
      }, timeout.value)
    }

    return new Promise<boolean>((resolve) => {
      _resolve = resolve
    })
  }

  // ผูกกับ event @confirm ของ ConfirmationDialog.vue (เวลาผู้ใช้กดปุ่ม "ยืนยัน") — resolve Promise
  // ของ calling() เป็น true แล้วซ่อน dialog
  function confirm () {
    alert.value = false
    if (_resolve) {
      _resolve(true)
      _resolve = null
    }
    scheduleClear()
  }

  // ผูกกับ event @close ของ ConfirmationDialog.vue (กดปุ่ม "ยกเลิก" หรือปิด dialog) และเรียกเองตอน
  // timeout หมดเวลา — resolve Promise ของ calling() เป็น false
  function close () {
    clearTimeoutID()
    alert.value = false
    if (_resolve) {
      _resolve(false)
      _resolve = null
    }
    scheduleClear()
  }
  // ล้างค่า state ทั้งหมดกลับเป็นค่าว่าง แต่หน่วงไว้ 150ms ก่อนล้างจริง (ไม่ล้างทันทีตอน alert.value
  // เป็น false) เพื่อไม่ให้ข้อความ/รูปภาพหายวูบไปก่อน dialog จะเล่น animation ปิดตัวเองจบ
  function scheduleClear () {
    clearClearID()
    clearID = setTimeout(() => {
      alert.value = false
      name.value = ''
      title.value = ''
      description.value = ''
      timeout.value = 0
      image.value = ''
      nameConfirmBtn.value = undefined
      nameCancelBtn.value = undefined
      width.value = undefined
      height.value = undefined
      maxWidth.value = undefined
      maxHeight.value = undefined
      isCustomTitle.value = false
      isCustomDescription.value = false
      clearID = null
    }, 150)
  }
  // ยกเลิก auto-close timer (ตัวที่ตั้งจาก option.timeout ตอน calling()) — เรียกก่อนตั้ง timer ใหม่
  // หรือตอน user ปิด dialog เองก่อนครบเวลา กัน timer เก่าไปเรียก close() ซ้ำ
  function clearTimeoutID () {
    if (timeoutID) {
      clearTimeout(timeoutID)
      timeoutID = null
    }
  }
  // ยกเลิก timer ของ scheduleClear() ที่ค้างอยู่ — เรียกตอน calling() ใหม่ถูกยิงซ้อนขึ้นมาก่อนตัวเก่า
  // จะเคลียร์ค่าเสร็จ กัน state ของรอบใหม่โดนรอบเก่าเคลียร์ทับ
  function clearClearID () {
    if (clearID) {
      clearTimeout(clearID)
      clearID = null
    }
  }

  return {
    alert,
    name,
    title,
    description,
    image,
    timeout,
    nameConfirmBtn,
    nameCancelBtn,
    width,
    height,
    maxWidth,
    maxHeight,
    isCustomTitle,
    isCustomDescription,
    bindings,
    calling,
    confirm,
    close
  }
})
