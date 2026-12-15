// ค่า auto-import ที่ vite.config.mts (แอปจริง) กับ vitest.config.ts ต้องใช้ "ชุดเดียวกัน" — แยกมาไว้ที่เดียว
// กันสองไฟล์เพี้ยนจากกัน (ถ้าเพิ่ม dir/lib ที่อยากให้ auto-import ให้แก้ที่ไฟล์นี้ไฟล์เดียว)
// ชื่อไฟล์ขึ้นต้น vite.config. เพื่อให้ tsconfig.node.json ครอบคลุมโดยไม่ต้องแก้ include
import type { Options } from 'unplugin-auto-import/types'

export const autoImportOptions: Options = {
  imports: [
    'vue',
    'vue-router',
    'vue-i18n',
    'pinia',
    { vuetify: ['useTheme', 'useDisplay'] }
  ],
  // สแกน export ของทุกไฟล์ .ts ใน 3 โฟลเดอร์นี้ แล้ว auto-import ด้วยชื่อ export (useBooks() เรียกได้เลย)
  dirs: [
    'src/stores/*.ts',
    'src/utils/*.ts',
    'src/composables/*.ts'
  ],
  vueTemplate: true
}
