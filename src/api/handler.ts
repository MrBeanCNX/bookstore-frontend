// จุดรวมการจัดการ error ของ api layer ทั้งหมด — ไฟล์เดียว (ตั้งใจไม่แยกไฟล์ เพราะเนื้อหาสั้นพอที่
// แยกแล้วจะเพิ่มภาระการเปิดไฟล์ไปมาโดยไม่ได้อะไรเพิ่ม) มี 2 ฟังก์ชันหลักที่ทุก <domain>.api.ts เรียกใช้
import { isAxiosError, isCancel } from 'axios'
import i18n from '@/plugins/i18n'
import { useSnackbarStore } from '@/stores/snackbar'
import type { Option as SnackbarOptions } from '@/stores/snackbar'

interface HandleErrorOptions {
  method?: string
  throwError?: boolean
  showSnackbar?: boolean
  snackbar?: SnackbarOptions
  prefixMessage?: string
}

// ดึงข้อความ error ที่ "อ่านรู้เรื่อง" ออกมาจาก error ที่รับมา ไม่ว่าจะเป็น error ประเภทไหน:
// - ถ้าเป็น error จาก axios (เรียก backend ไม่สำเร็จ) ให้ดึง messageTh/messageEn จาก response body
//   ตาม locale ปัจจุบัน ถ้า backend ไม่ได้ส่ง message มาด้วยเลยค่อย fallback ไปใช้ error.message ของ axios
// - ถ้าเป็น Error object ปกติ (ไม่ใช่จาก axios) ใช้ error.message ตรงๆ
// - ถ้าไม่ใช่ Error object เลย (เช่น throw string/object ธรรมดา) แปลงเป็น string ด้วย String()
function extractMessage (error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data
    const localized = i18n.global.locale.value === 'th' ? data?.messageTh : data?.messageEn
    return localized ?? data?.messageEn ?? error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return String(error)
}

// ฟังก์ชันจัดการ error กลาง — log ลง console เสมอ, โชว์ snackbar ถ้าขอ (showSnackbar: true),
// แล้ว "throw ต่อ" หรือ "คืนข้อความ" ตามที่ขอ
// ใช้ overload 2 แบบเพื่อให้ TypeScript รู้ผลลัพธ์ตาม option ที่ส่งมา:
//   - ส่ง { throwError: true } มา -> compiler รู้ว่าฟังก์ชันนี้ throw เสมอ ไม่มีทาง return (never)
//     เอาไปใช้หลัง catch แล้วต่อท้ายด้วย return ได้เลยโดยไม่ error "not all code paths return a value"
//   - ไม่ส่ง throwError (หรือส่ง false) -> compiler รู้ว่าได้ string กลับมาแน่นอน
// (ดูตัวอย่างการใช้ overload แบบนี้ที่ handleCall() ด้านล่าง กับใน BooksPage.vue ที่เรียก
// handleError(err, { showSnackbar: true, method: '...' }) แล้วใช้ผลลัพธ์เป็น string ต่อได้เลย)
export function handleError (error: unknown, options: HandleErrorOptions & { throwError: true }): never
export function handleError (error: unknown, options?: HandleErrorOptions): string
export function handleError (error: unknown, options: HandleErrorOptions = {}): string | never {
  const message = extractMessage(error)
  const {
    method,
    throwError = false,
    showSnackbar = false,
    snackbar,
    prefixMessage
  } = options

  // request ที่ถูกยกเลิกเอง (AbortController จาก composable ตอน id/ตัวกรองเปลี่ยน) ไม่ใช่ error จริง —
  // ไม่ log ไม่โชว์ snackbar แค่ throw ต่อให้ตัวเรียกรู้ว่าถูก cancel
  if (isCancel(error)) {
    if (throwError) throw error
    return message
  }

  if (isAxiosError(error)) {
    console.error(
      i18n.global.t('ERROR_FROM_API', { text: method ?? '-' }),
      error.message,
      error.response?.data
    )
  } else {
    console.error(i18n.global.t('ERROR_OCCURRED'), message)
  }

  if (showSnackbar) {
    const snackbarStore = useSnackbarStore()
    snackbarStore.calling(
      prefixMessage ? `${prefixMessage} ${message}` : message,
      {
        type: 'error',
        timeout: 2000,
        location: 'top',
        variant: 'elevated',
        ...snackbar
      }
    )
  }

  if (throwError) throw error

  return message
}

// ตัว wrapper ที่ทุกฟังก์ชันใน <domain>.api.ts เรียกใช้แทนการเขียน try/catch เองทุกครั้ง —
// รับชื่อ method (ใช้ log ว่า error เกิดจากการเรียก endpoint ไหน เช่น "getBooks", "createBook")
// กับฟังก์ชัน async ที่จะรัน ถ้ารันสำเร็จคืนผลลัพธ์ตรงๆ ถ้า error จะเรียก handleError() ด้วย
// throwError: true เสมอ (แปลว่า error จะถูก throw ต่อไปให้ตัวที่เรียก .api.ts โมดูลนั้นๆ จัดการเอง
// อีกที เช่น composable จับไปเก็บใน error ref, หรือหน้า page เรียก handleError ซ้ำพร้อม
// showSnackbar: true) — ฟังก์ชันนี้เองไม่โชว์ snackbar หรือทำอะไรมากไปกว่า log + throw
export async function handleCall<T> (method: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    return handleError(error, { method, throwError: true })
  }
}
