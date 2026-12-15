// จุดรวมการติดตั้ง Vue plugin ทั้งหมดของแอป — ไฟล์เดียวที่เรียก app.use() เพื่อให้เห็นภาพรวมว่าแอปมี
// plugin อะไรบ้างในที่เดียว ไม่กระจายอยู่หลายไฟล์
import { watch, type App } from 'vue'
import store from './pinia'
import i18n from './i18n'
import router from '@/router'
import vuetify from './vuetify'
import { usePreferencesStore } from '@/stores/preferences'

// เรียกจาก main.ts ตอน bootstrap แอป — vuetify/store/i18n ต้อง .use() ก่อน router เพราะ router
// guard (router/index.ts) เรียก useAuthStore() ตอน navigate ครั้งแรก ซึ่งต้องมี pinia (store)
// ติดตั้งใน app instance ไว้ก่อนแล้วถึงจะใช้งานได้
export function registerPlugins (app: App) {
  app
    .use(vuetify)
    .use(store)
    .use(i18n)
    .use(router)

  // สร้าง preferences store ก่อน mount: persistedstate คืนค่า theme ที่จำไว้ทันทีตอนสร้าง store แล้ว watch
  // (sync) ส่งเข้า Vuetify จึงไม่มีจังหวะที่เห็นธีมสว่างวาบก่อนเปลี่ยนเป็นธีมมืด และทุกการเปลี่ยน theme ในอนาคต
  // ผ่านจุดเดียวนี้
  const preferences = usePreferencesStore(store)
  watch(() => preferences.theme, name => vuetify.theme.change(name), { immediate: true, flush: 'sync' })
}
