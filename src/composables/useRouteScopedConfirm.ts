// ถามยืนยัน (global confirmation dialog) ก่อนทำ mutation กับ entity ของหน้า detail โดยผูกคำถามกับ
// "entity ที่ถูกถาม" — หน้า detail ใช้ component ซ้ำเมื่อ route param เปลี่ยน (/books/A -> /books/B) แต่ dialog
// เป็น global (App.vue) ไม่หายไปพร้อม route จึงเกิดช่องว่าง: ผู้ใช้ยืนยันคำถามของ A แต่ handler กลับไปอ่าน id
// จาก entity ปัจจุบัน (กลายเป็น B) แล้วลบ B แทน ที่นี่ปิดช่องนั้นสองชั้น:
//   1. id ของ route เปลี่ยน หรือหน้าถูก unmount -> ปิด dialog ที่ "หน้านี้" เปิดไว้ (ถือว่ายกเลิก operation)
//      เช็คด้วย name ของ dialog จึงไม่ไปปิด dialog ใหม่ที่ถูกเปิดแทนโดยที่อื่น
//   2. confirm() คืน true เฉพาะเมื่อผู้ใช้ยืนยัน "และ" ยังอยู่ที่ entity เดิม — ผู้เรียกต้องใช้ targetId ที่
//      จับไว้ก่อน await ไปเรียก API ต่อ ห้ามอ่าน id จาก entity ที่ reactive อีก
// ใช้งาน: const { confirm } = useRouteScopedConfirm(routeId) แล้ว `if (!await confirm(target.id, {...})) return`
import { onScopeDispose, watch } from 'vue'
import { useConfirmationStore } from '@/stores/confirmation'

type Calling = ReturnType<typeof useConfirmationStore>['calling']

export function useRouteScopedConfirm (id: () => string | undefined) {
  const confirmationStore = useConfirmationStore()
  // name ของ dialog ที่หน้านี้เปิดค้างอยู่ (ถ้ามี)
  let pendingName: string | null = null

  function cancelPending () {
    if (pendingName !== null && confirmationStore.name === pendingName) confirmationStore.close()
    pendingName = null
  }

  watch(id, cancelPending)
  onScopeDispose(cancelPending)

  async function confirm (targetId: string, message: Parameters<Calling>[0], option?: Parameters<Calling>[1]) {
    pendingName = message.name
    const confirmed = await confirmationStore.calling(message, option)
    if (pendingName === message.name) pendingName = null
    return confirmed && id() === targetId
  }

  return { confirm }
}
