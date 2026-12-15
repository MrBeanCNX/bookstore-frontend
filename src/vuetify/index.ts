// แปลงชุดสีดิบจาก color.ts ให้เป็น Vuetify ThemeDefinition 2 ชุด (light/dark) — เป็นค่าที่ plugins/vuetify.ts
// เอาไปใส่ใน createVuetify({ theme: { themes: { light, dark } } })
import type { ThemeDefinition } from 'vuetify'
import { lightColors, darkColors, type Palette } from './color.ts'

// ฟังก์ชันเดียวแปลงทั้งสองธีม — คีย์แบบ 'primary-lighten-1' คือชื่อ CSS class/variable ที่ Vuetify จะ generate
// ให้ใช้เป็น text-primary-lighten-1, bg-primary-lighten-1 ฯลฯ ได้ทั่วแอป เพิ่ม/ลบสีให้แก้ที่ Palette (color.ts)
// กับที่นี่ที่เดียว ไม่ต้องไล่แก้สองธีม
export function toTheme (dark: boolean, c: Palette): ThemeDefinition {
  return {
    dark,
    colors: {
      // main colors
      primary: c.primary.base,
      'primary-lighten-1': c.primary.lighten1,
      secondary: c.secondary.base,
      'secondary-lighten-1': c.secondary.lighten1,
      'secondary-lighten-2': c.secondary.lighten2,

      // status colors
      error: c.error.base,
      'error-lighten-1': c.error.lighten1,
      warning: c.warning.base,
      success: c.success.base,
      info: c.info.base,

      grey: c.grey.base,
      'grey-lighten-1': c.grey.lighten1,
      'grey-lighten-2': c.grey.lighten2,
      'grey-lighten-3': c.grey.lighten3,
      'grey-darken-1': c.grey.darken1,
      'grey-darken-2': c.grey.darken2,
      'grey-darken-3': c.grey.darken3
    }
  }
}

// ธีมสว่าง (ค่าเริ่มต้นของแอป)
export const light = toTheme(false, lightColors)

// ธีมมืด — พาเลตต์ของตัวเอง (darkColors) ไม่ใช่ค่าเดียวกับ light ที่แค่ติด dark: true
export const dark = toTheme(true, darkColors)
