// สร้าง Vuetify instance กลาง — import CSS ของ mdi icon font และ vuetify base styles ไว้ที่นี่
// (ไม่ใช่ index.html) เพื่อให้ Vite bundle ให้อัตโนมัติ
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { light, dark } from '@/vuetify'
import { th, en } from 'vuetify/locale'
import i18n from './i18n'

export default createVuetify({
  // locale ที่นี่คือข้อความ built-in ของตัว Vuetify เอง (เช่น label ปุ่ม "ปิด"/"ยืนยัน" ใน
  // v-data-table, v-pagination ฯลฯ) คนละชุดกับ src/locales/*.json ที่เป็นข้อความของแอปเราเอง
  // ตั้งค่าเริ่มต้นจาก i18n.global.locale.value (ค่าตอน build/โหลดครั้งแรก) — ถ้าแอปสลับภาษาระหว่างใช้งาน
  // (runtime) ค่านี้จะไม่ re-run ใหม่ เพราะอ่านครั้งเดียวตอนสร้าง instance ไม่ได้ผูก reactive กับ i18n locale
  locale: {
    locale: i18n.global.locale.value,
    fallback: 'en',
    messages: { th, en }
  },
  theme: {
    // theme ที่ผู้ใช้เลือกถูกจำและนำมาใช้โดย stores/preferences.ts (ผ่าน registerPlugins) ก่อน mount
    defaultTheme: 'light',
    // สี primary/secondary/error ฯลฯ มาจาก src/vuetify/index.ts (อ้างอิง src/vuetify/color.ts)
    themes: { light, dark }
  }
})
