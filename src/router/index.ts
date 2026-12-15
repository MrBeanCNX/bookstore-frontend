// สร้าง router instance จริง + navigation guard (การเช็คสิทธิ์ก่อนเปลี่ยนหน้า) — แยกจาก
// ./routes.ts ที่มีแค่ข้อมูล route ดิบๆ (RouteRecordRaw[]) ไม่ผูกกับ Vue app instance ใดๆ ไฟล์นี้ถูก
// import ไปติดตั้งผ่าน app.use() ใน plugins/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import { onAuthExpired } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { resolveRedirect } from '@/utils/redirect'
import { routes } from './routes'

const router = createRouter({
  // createWebHistory ใช้ HTML5 history API (URL ไม่มี #) — BASE_URL มาจาก Vite env ตาม base ที่
  // ตั้งใน vite.config.mts (ปัจจุบันคือ '/')
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

// ผูกกับ event ที่ src/api/client.ts ยิงตอน refresh token ใช้ไม่ได้แล้วจริงๆ (401 ซ้ำหลัง retry
// ด้วย token ใหม่แล้วยังไม่ผ่าน) — เคลียร์ session แล้วเด้งไปหน้า login ทันที ลงทะเบียนที่นี่ (ไม่ใช่
// ใน stores/auth.ts) เพราะ "เด้งหน้า" เป็นหน้าที่ของ router: ทิศทาง dependency เลยเป็น
// router -> store ทางเดียว store ไม่ต้อง import router กลับ (ไม่เกิด circular import)
// useAuthStore() ถูกเรียกตอน event เกิดจริง (หลัง app.use(pinia) แล้ว) ไม่ใช่ตอน import โมดูล
onAuthExpired(() => {
  useAuthStore().clearSession()
  const current = router.currentRoute.value
  // จำหน้าที่ผู้ใช้อยู่ไว้ให้กลับมาหลัง login ใหม่ (ถ้าอยู่หน้า login อยู่แล้วก็ไม่ต้องจำซ้ำ)
  router.push(current.name === 'LoginPage'
    ? { name: 'LoginPage' }
    : { name: 'LoginPage', query: { redirect: current.fullPath } })
})

// bootstrap() (กู้คืน session จาก refresh token ตอนแอปเพิ่งโหลด) ต้องรันแค่ "ครั้งเดียว" — เก็บเป็น
// Promise (ไม่ใช่ flag boolean) เพื่อให้ navigation รอบถัดไปรอผลของตัวเดิมได้ ถ้ามันยังไม่เสร็จ
// (module-level เพราะ guard ถูกเรียกซ้ำทุกครั้งที่ navigate แต่ค่านี้ต้องอยู่ข้ามแต่ละครั้ง)
const BOOTSTRAP_TIMEOUT_MS = 5000
let bootstrapPromise: Promise<void> | null = null
let bootstrapSettled = false
// จำว่าเคยรอจน timeout ไปแล้ว — การ redirect ไปหน้า login หลัง timeout จะวิ่งเข้า guard อีกรอบ
// ถ้าไม่จำ มันจะรออีก 5 วินาที (รวม 10 วินาทีกว่าผู้ใช้จะเห็นหน้า login)
let bootstrapTimedOut = false

// รอให้ bootstrap() เสร็จ แต่รอไม่เกิน BOOTSTRAP_TIMEOUT_MS "รวมครั้งเดียว" กันแอป "ค้าง" ถ้า backend ช้า
// ถ้า timeout ชนะ bootstrap จะยังรันต่อเบื้องหลัง (ไม่ถูกยกเลิก) แล้วค่อยพาผู้ใช้กลับเข้าแอปเองในจังหวะ
// ที่มันสำเร็จ (ดู finally ด้านล่าง) clearTimeout เสมอ ไม่ให้ timer ค้างหลัง bootstrap เสร็จก่อน
async function waitForBootstrap (authStore: ReturnType<typeof useAuthStore>) {
  if (bootstrapSettled || bootstrapTimedOut) return

  bootstrapPromise ??= authStore.bootstrap().finally(() => {
    bootstrapSettled = true
    // กรณี timeout ชนะไปแล้ว (ผู้ใช้ถูกเด้งไปหน้า login) แต่ session กู้คืนได้ทีหลัง — พากลับเข้าแอป
    // ไม่งั้นผู้ใช้ที่ล็อกอินอยู่จะค้างอยู่ที่หน้า login ทั้งที่ session ยังดี
    if (authStore.isAuthenticated && router.currentRoute.value.name === 'LoginPage') {
      router.replace(resolveRedirect(router.currentRoute.value.query.redirect))
    }
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, BOOTSTRAP_TIMEOUT_MS) })
  try {
    // แข่งกันว่าใครเสร็จก่อน แล้ว await จะไปต่อทันทีตามผลของตัวนั้น (รอกู้ session แต่ไม่เกิน 5 วินาที)
    // - bootstrapPromise: กู้ session จาก backend
    // - timeout: นาฬิกาจับเวลา 5 วินาที
    await Promise.race([bootstrapPromise, timeout])
    if (!bootstrapSettled) bootstrapTimedOut = true
  } finally {
    clearTimeout(timer)
  }
}

// Navigation guard หลักของทั้งแอป — รันก่อนทุกครั้งที่จะเปลี่ยนหน้า ตรวจ 3 อย่างตามลำดับ:
router.beforeEach(async (to) => {
  const authStore = useAuthStore()

  // 1. รอ bootstrap() (กู้ session) ให้เสร็จก่อนตัดสินใจ แต่ไม่เกิน 5 วินาทีต่อครั้ง (ดู
  //    waitForBootstrap) ถ้าหมดเวลา isAuthenticated ยังเป็น false = ถือว่ายังไม่ login ซึ่งปลอดภัย
  //    กว่าปล่อยเข้าหน้าที่ต้อง auth และถ้า session กู้ได้ทีหลังก็จะถูกพากลับเข้าแอปอัตโนมัติ
  await waitForBootstrap(authStore)

  // 2. หน้าที่ต้อง login (meta.requiresAuth) แต่ยังไม่ login -> เด้งไปหน้า login พร้อมจำปลายทางเดิม
  //    ไว้ใน ?redirect= เพื่อให้ login เสร็จแล้วกลับมาหน้าที่ตั้งใจจะเข้า (เช่น ลิงก์ /orders/123)
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'LoginPage', query: { redirect: to.fullPath } }
  }

  // 3. หน้าที่ต้องเป็นแอดมิน (meta.requiresAdmin) แต่ user ปัจจุบันไม่ใช่แอดมิน -> เด้งกลับ Home
  //    (นี่คือแค่ชั้นป้องกันฝั่ง UI ให้ non-admin ไม่หลงเข้าหน้าที่เรียก API แล้วจะโดน 403 อยู่ดี —
  //    ตัวบังคับสิทธิ์จริงคือ backend requireAdmin ไม่ใช่ guard นี้)
  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    return { name: 'HomePage' }
  }

  // 4. login อยู่แล้วแต่พยายามเข้าหน้า login ซ้ำ -> เด้งไปปลายทางใน ?redirect= (ถ้ามีและปลอดภัย)
  //    ไม่งั้น Home (กันเห็นฟอร์ม login ทั้งที่ล็อกอินอยู่แล้ว)
  if (to.name === 'LoginPage' && authStore.isAuthenticated) {
    return resolveRedirect(to.query.redirect)
  }

  // ผ่านทุกเงื่อนไข -> อนุญาตให้ไปหน้าที่ขอได้ตามปกติ
  return true
})

export default router
