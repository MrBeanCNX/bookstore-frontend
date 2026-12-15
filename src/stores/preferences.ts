// การตั้งค่าส่วนตัวของผู้ใช้ที่ต้องจำข้ามการ reload (ตอนนี้มีแค่ theme) — เป็น Pinia store ที่เปิด persist ผ่าน
// pinia-plugin-persistedstate (ติดตั้งไว้ใน plugins/pinia.ts) เหมือน cart จึงไม่ต้องเขียนโค้ด localStorage เอง
// store นี้เป็น "แหล่งความจริง" ของ theme: UI (TopBar) แก้ที่นี่ แล้ว registerPlugins() (plugins/index.ts)
// ผูกค่านี้เข้ากับ Vuetify ทีเดียว — อย่าเรียก theme.change() ตรงๆ ที่อื่น ไม่งั้นค่าที่จำไว้จะไม่ตรงกับที่แสดง
const THEMES = ['light', 'dark'] as const
type ThemeName = (typeof THEMES)[number]

export const usePreferencesStore = defineStore('preferences', () => {
  const theme = shallowRef<ThemeName>('light')

  // รับเฉพาะชื่อ theme ที่มีจริง (v-btn-toggle ส่งมาเป็น string)
  function setTheme (next: string) {
    if ((THEMES as readonly string[]).includes(next)) theme.value = next as ThemeName
  }

  return { theme, setTheme }
}, {
  persist: {
    pick: ['theme'],
    // ค่าที่เก็บไว้อาจเก่าหรือถูกแก้มือ (เช่น ชื่อ theme ที่ไม่มีแล้ว) — ถ้าไม่รู้จักให้กลับไปค่าเริ่มต้น
    afterHydrate: ({ store }) => {
      if (!(THEMES as readonly string[]).includes(store.theme)) store.theme = 'light'
    }
  }
})
