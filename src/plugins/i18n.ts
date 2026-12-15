// สร้าง vue-i18n instance กลาง — ข้อความทุกภาษาโหลดมาจาก src/locales/*.json (ไฟล์ละภาษา)
import { watch } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import th from '@/locales/th.json'

// legacy: false ใช้ Composition API mode (useI18n()) แทน Options API mode
// ภาษาเริ่มต้นคือไทย ถ้า key ไหนขาดจะ fallback ไปอังกฤษ — แต่ทุก key ต้องมีทั้งสองภาษาอยู่ดี
// (มี spec ตรวจ key parity ของ en.json/th.json ไว้ที่ src/locales/__tests__/locales.spec.ts)
const i18n = createI18n({
  legacy: false,
  locale: 'th',
  fallbackLocale: 'en',
  messages: { en, th }
})

// <html lang> ต้องตรงกับภาษาที่แสดงอยู่เสมอ (screen reader ใช้เลือกเสียงอ่าน, เบราว์เซอร์ใช้ตัดคำ/เลือกฟอนต์/ถามแปล)
// ผูกที่ locale โดยตรงจึงครอบคลุมทุกทางที่ภาษาเปลี่ยน รวมถึงค่าเริ่มต้นตอนโหลดแอป (immediate)
watch(i18n.global.locale, (locale) => {
  document.documentElement.lang = locale
}, { immediate: true })

export default i18n
