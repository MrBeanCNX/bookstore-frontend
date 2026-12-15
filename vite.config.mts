// ตั้งค่า Vite ของทั้งแอป — ไฟล์นี้คือที่มาของ "auto-import" (เรียก ref/watch/useBooks/ฯลฯ ได้เลย
// โดยไม่ต้อง import) และ "auto-register component" (เรียก <BookCard> ในเทมเพลตได้เลยโดยไม่ต้อง
// import) ที่ใช้ทั่วทั้งโปรเจกต์ — ถ้าเพิ่มโฟลเดอร์ใหม่ที่อยากให้ auto-import (composables/utils/
// stores) ต้องมาเพิ่ม path ใน dirs ของ autoImport() ด้านล่างด้วย ไม่งั้นจะ auto-import ไม่ได้
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import autoImport from 'unplugin-auto-import/vite'
import components from 'unplugin-vue-components/vite'
import vueDevTools from 'vite-plugin-vue-devtools'
import vue from '@vitejs/plugin-vue'
import { autoImportOptions } from './vite.config.shared'

// ใช้ function form ของ defineConfig เพื่อรับ mode (ค่าจาก --mode dev|uat|prod ตอนรัน
// npm run serve:xxx/build:xxx) — mode ในที่นี้ไม่ใช่ 'development'/'production' แบบ default ของ Vite
// แต่เป็นชื่อ env file (.env.dev/.env.uat/.env.prod) ที่ตั้งเองในโปรเจกต์นี้
export default defineConfig(({ command, mode }) => {
  const isDev = mode === 'dev'
  // กันเผลอ build uat/prod ทั้งที่ .env ยังชี้ localhost — bundle จะเรียก API ที่เครื่องผู้ใช้เองแล้วพังตอนใช้งานจริง
  // (client.ts เช็คแค่ว่า env ว่างหรือไม่) เช็คเฉพาะตอน build; serve:uat/serve:prod ใช้ localhost ทดสอบในเครื่องได้
  if (command === 'build' && (mode === 'uat' || mode === 'prod')) {
    const { VITE_API_DOMAIN } = loadEnv(mode, process.cwd(), 'VITE_')
    if (VITE_API_DOMAIN?.includes('localhost')) {
      throw new Error(`VITE_API_DOMAIN in .env.${mode} points to localhost (${VITE_API_DOMAIN}) — set the real API domain before building`)
    }
  }
  return {
    base: '/',
    plugins: [
      // Vue DevTools browser extension ใช้ได้แค่ตอน mode dev เท่านั้น (ไม่ bundle ติดไปกับ build
      // uat/prod ให้หนักโดยไม่จำเป็น)
      isDev ? vueDevTools() : [],
      // ตัวการ์ดหลักของ auto-import — เรียก ref/computed/watch (จาก vue), useRouter/useRoute
      // (vue-router), useI18n (vue-i18n), defineStore/storeToRefs (pinia) ได้ทั่วแอปโดยไม่ต้อง
      // import เอง แถมยังสแกนทุกไฟล์ .ts ใน 3 โฟลเดอร์ (stores/utils/composables) แล้ว auto-import
      // ฟังก์ชันที่ export ออกมาด้วยชื่อไฟล์เป็นชื่อฟังก์ชันโดยตรง (เช่น useBooks() เรียกได้เลย
      // ไม่ต้อง import { useBooks } from '@/composables/useBooks')
      autoImport({
        ...autoImportOptions,
        // ไฟล์ .d.ts ที่ generate ให้อัตโนมัติทุกครั้งที่ dev server สแกนเจอฟังก์ชันใหม่ — gitignored,
        // ห้ามแก้มือ (ดู CLAUDE.md) ถ้าเพิ่ม composable ใหม่แล้ว type-check ยัง error ว่าไม่รู้จักชื่อ
        // ฟังก์ชัน ให้รัน dev server ทิ้งไว้สักพักให้มันสแกนใหม่ก่อน
        dts: 'src/auto-imports.d.ts',
        // ปิดไว้: eslint.config.js ไม่ได้อ่าน .eslintrc-auto-import.json (ไฟล์นี้เคย generate แล้ว commit ทิ้งไว้เฉยๆ)
        eslintrc: {
          enabled: false
        }
      }),
      // auto-register component: ใช้ <BookCard>, <MyPagination> ฯลฯ ในเทมเพลตได้เลยโดยไม่ต้อง
      // import — สแกนหาไฟล์ .vue ใน src/components/ ทั้งหมด (recursive) เอาชื่อไฟล์เป็นชื่อ component
      components({
        dts: 'src/components.d.ts'
      }),
      vue({ template: { transformAssetUrls } }),
      // ต้องอ้าง src/styles/vuetify.scss ตรงนี้ให้ตรงกับชื่อไฟล์จริงเป๊ะ ถ้า rename ไฟล์นั้นแล้วลืม
      // แก้ที่นี่ build จะพังทันที ("Can't find stylesheet to import" ทุก component ของ Vuetify)
      vuetify({
        autoImport: true,
        styles: {
          configFile: 'src/styles/vuetify.scss'
        }
      })
    ],
    optimizeDeps: {
      // vuetify ต้อง exclude: vite-plugin-vuetify แปลง import เป็นรายคอมโพเนนต์และ inject sass
      // (styles.configFile) ได้เฉพาะตอน Vite ไม่ pre-bundle ตัวมัน — ส่วน vue-router เคย exclude ตามแม่แบบ
      // scaffold (ที่ใช้ unplugin-vue-router) แต่โปรเจกต์นี้ลงทะเบียน route เอง จึงให้ pre-bundle ปกติ
      exclude: [
        'vuetify'
      ]
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('src', import.meta.url))
      },
      extensions: [
        '.js',
        '.json',
        '.jsx',
        '.mjs',
        '.ts',
        '.tsx',
        '.vue'
      ]
    },
    server: {
      port: 5173
    },
    css: {
      preprocessorOptions: {
        scss: {
          // inject 2 ไฟล์นี้ (variable.scss, mixin.scss) เข้าไปทุกไฟล์ .scss ในโปรเจกต์อัตโนมัติ
          // (รวมถึง <style lang="scss"> ในทุก .vue component) โดยไม่ต้องเขียน @use เองทุกไฟล์ —
          // เพราะแบบนั้น variable.scss กับ mixin.scss ที่มี token/mixin กลางของแอปจะพร้อมใช้ทุกที่เสมอ
          additionalData: `
            @use '@/styles/variable' as *;
            @use '@/styles/mixin' as *;
          `
        }
      }
    }
  }
})
