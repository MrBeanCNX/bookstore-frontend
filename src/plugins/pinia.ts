// สร้าง Pinia instance กลางของแอป — ทุก store (auth, cart, snackbar, confirmation) ใช้ instance นี้
// ร่วมกันผ่าน app.use(store) ใน plugins/index.ts
import { createPinia } from 'pinia'
import piniaPluginPersistedState from 'pinia-plugin-persistedstate'

const pinia = createPinia()
// ติดตั้ง persistedstate plugin ให้ pinia — เป็นแค่การ "เปิดสวิตช์" ให้ทุก store ใช้ตัวเลือก
// `persist: true` ได้ (เช่น stores/cart.ts) แต่ store ที่ไม่ได้ตั้ง persist ก็จะไม่ถูกเก็บลง
// localStorage เหมือนเดิม — ไม่ได้บังคับทุก store ต้อง persist
pinia.use(piniaPluginPersistedState)

export default pinia
