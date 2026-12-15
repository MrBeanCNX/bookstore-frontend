// Config แยกต่างหากจาก vite.config.mts (ไม่ได้ share กัน) เพราะแอปตัวจริงใช้ plugin ชุดใหญ่กว่านี้
// มาก (vue-devtools, scss config ฯลฯ) ที่ test ไม่จำเป็นต้องมี — เอาแค่ส่วนที่ทำให้ composable/store/
// component ที่ใช้ auto-import ทำงานได้ถูกต้องตอนรัน test
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import autoImport from 'unplugin-auto-import/vite'
import components from 'unplugin-vue-components/vite'
import { autoImportOptions } from './vite.config.shared'

export default defineConfig({
  plugins: [
    // ต้องมี plugin ตัวนี้ด้วย เพราะ composable/store จริง (useBooks.ts, stores/cart.ts ฯลฯ) เขียน
    // โดยใช้ ref/computed/watch/defineStore แบบ auto-import (ไม่มี import statement เอง) ถ้าไม่ตั้ง
    // plugin นี้ใน vitest config ด้วย ตัวแปรพวกนี้จะเป็น "undefined ไม่รู้จัก" ตอนรัน test ทันที
    // imports/dirs ต้องตรงกับที่ตั้งไว้ใน vite.config.mts (ชุดเดียวกัน ไม่ต้องเผื่อมากกว่านั้น)
    // dts: false เพราะไม่ต้องการให้ vitest generate ไฟล์ auto-imports.d.ts ซ้ำกับที่ vite.config.mts
    // สร้างไว้แล้ว (ไฟล์เดียวพอ ใช้ร่วมกันได้)
    // ใช้ชุดเดียวกับแอปจริง (vite.config.shared.ts) — dts: false เพราะไฟล์ auto-imports.d.ts ให้ vite.config.mts เป็นคนสร้าง
    autoImport({ ...autoImportOptions, dts: false }),
    // auto-register component ใน src/components/ (BookCard, MyPagination ฯลฯ) เหมือนแอปจริง เพื่อให้
    // เทสต์ mount .vue ได้โดยไม่ต้อง import component ลูกเอง
    components({ dts: false }),
    // compile .vue (SFC) — จำเป็นสำหรับเทสต์ component/page
    vue({ template: { transformAssetUrls } }),
    // auto-import component ของ Vuetify (v-card, v-btn ฯลฯ) ใน template; styles: 'none' ข้าม Sass ทั้งหมด
    // เพราะเทสต์ไม่ตรวจหน้าตา (เร็วขึ้นมาก และไม่ต้องพึ่ง sass-embedded ตอนรันเทสต์)
    vuetify({ autoImport: true, styles: 'none' })
  ],
  resolve: {
    alias: {
      // ต้องตั้ง alias @ ซ้ำในนี้ (ไม่ inherit จาก vite.config.mts) เพราะ vitest ไม่ได้อ่าน
      // vite.config.mts มาใช้เลย เป็น config แยกอิสระต่อกัน
      '@': fileURLToPath(new URL('src', import.meta.url))
    }
  },
  test: {
    // jsdom จำลอง browser DOM ให้ mount component ได้ (@vue/test-utils) — composable/store ล้วนไม่ได้
    // ใช้ DOM แต่ใช้ environment เดียวกันทั้งโปรเจกต์ให้ config เรียบง่าย
    environment: 'jsdom',
    // vitest ไม่โหลด .env.dev/.env.uat/.env.prod (mode คือ 'test') — client.ts ต้องการ 2 ค่านี้ จึงกำหนดให้ตรงนี้
    env: { VITE_API_DOMAIN: 'http://localhost:3000', VITE_API_PREFIX: 'api' },
    // stub API ที่ jsdom ไม่มีแต่ Vuetify เรียกใช้ (ResizeObserver, matchMedia ฯลฯ)
    setupFiles: ['src/test/setup.ts'],
    // Vuetify ต้องผ่าน transform ของ Vite (ไม่ใช่ externalize ไปให้ Node โหลดตรงๆ) ไม่งั้น import .css/
    // directive ภายใน package จะพัง
    server: { deps: { inline: ['vuetify'] } },
    // ไม่ประมวลผล CSS/SCSS ใน <style> ของ component — เทสต์ไม่ตรวจหน้าตา
    css: false
  }
})
