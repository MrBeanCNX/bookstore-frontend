# Bookstore Vue architecture reference

โปรเจกต์ตัวอย่างสำหรับศึกษาและอ้างอิงโครงสร้าง Vue: authentication, CRUD, list/detail pages, orders, persisted cart และ tests ที่ใช้ components/composables/stores/router จริง เหมาะสำหรับให้ Claude Code อ่านเป็น reference แล้วปรับเข้ากับโปรเจกต์เป้าหมาย

## เริ่มต้น

ใช้ Node.js 22.13 ขึ้นไปในสาย 22 และ npm; baseline นี้ตรวจบน Node 22.23.4 / npm 10.9.9 ใช้ `npm ci` เพื่อคง dependency versions ตาม `package-lock.json`

```powershell
# Windows: ใช้ uppercase drive path โดยเฉพาะตอนรัน Vitest
Set-Location D:/Training/Tech/BookstoreTraining/bookstore-frontend
npm ci
npm run mcp
```

`npm run mcp` สร้าง `CLAUDE.md`, `AGENTS.md` และ agent/MCP configuration จาก `.ruler/` ใหม่หลัง clone/worktree ไม่ต้องแก้ generated files ด้วยมือ

### Backend และ generated types

1. เปิด bookstore-backend ที่รองรับ contract เดียวกันบน `http://localhost:3000` ให้ `/api/openapi/json` ใช้งานได้ รวม database/seed/auth ตามคู่มือของ backend
2. ตรวจ `.env.dev`, `.env.uat`, `.env.prod` ทั้งสามไฟล์ปัจจุบันชี้ localhost และมีตัวอย่าง public configuration เท่านั้น
3. รันตามลำดับ:

```powershell
npm run generate:types
npm run build-dev-only
npm run type-check
npm run serve:dev
```

Dev server ใช้ port 5173; หาก port ถูกใช้ Vite อาจเลือก port ถัดไป ดู URL ที่ terminal แสดง

`generate:types` ปัจจุบัน hardcode `http://localhost:3000/api/openapi/json` ใน `package.json` การเปลี่ยน Vite mode ไม่เปลี่ยน URL นี้ หากใช้ backend อื่นให้ปรับ script หรือรัน:

```powershell
npx openapi-typescript <backend-openapi-url> -o src/api/generated/schema.d.ts
```

`schema.d.ts` ถูก commit ไว้ (เพื่อให้ CI และ fresh clone type-check ได้โดยไม่ต้องมี backend) เมื่อ backend contract เปลี่ยนให้รัน `generate:types` แล้ว commit diff พร้อมแก้ API modules ตาม compile errors ส่วน `auto-imports.d.ts` และ `components.d.ts` เป็น generated/ignored files ไม่มากับ fresh clone ขั้น build ข้างต้นสร้างสองไฟล์นี้ผ่าน Vite plugins ก่อน standalone type-check ห้ามเขียน declarations ปลอมเพื่อให้ type-check ผ่าน

Frontend ไม่เริ่ม backend/database ให้ ไม่สร้างบัญชีให้ และไม่มี default credentials กำหนดผู้ใช้ทดสอบตาม backend ที่ใช้งาน

## Environment และ commands

| งาน | Commands |
| --- | --- |
| Dev server | `npm run serve:dev`, `serve:uat`, `serve:prod` |
| Type-check + bundle | `npm run build:dev`, `build:uat`, `build:prod` |
| Preview bundle | `npm run preview:dev`, `preview:uat`, `preview:prod` |
| ตรวจคุณภาพ | `npm run lint`, `npm run type-check`, `npm test` |
| Watch tests | `npm run test:watch` |
| API schema | `npm run generate:types` |
| Agent instructions | `npm run mcp` |

Vite ใช้ modes `dev|uat|prod` โหลด `.env.<mode>` โดยตรง `VITE_API_DOMAIN` ไม่มี trailing slash และ `VITE_API_PREFIX` ไม่มี leading slash ทุก `VITE_*` value เข้าถึงได้จาก client bundle จึงห้ามใส่ secrets ต้องกำหนด deployment values ก่อน build/deploy; ชื่อ `prod` ไม่ได้ทำให้ localhost กลายเป็น production API อัตโนมัติ

## โครงสร้าง

| ตำแหน่ง | หน้าที่ |
| --- | --- |
| `src/plugins/` | ติดตั้ง Vuetify, Pinia, i18n, Router ผ่าน `registerPlugins` |
| `src/router/` | Manual routes และ auth/admin guards |
| `src/api/client.ts`, `handler.ts` | HTTP transport, session handling และ error handling |
| `src/api/modules/<domain>/` | API functions, schema-derived types และ mapper เฉพาะเมื่อมี transform |
| `src/composables/` | Reactive list/detail behavior, debounce, URL state และ scoped confirmation |
| `src/stores/` | Shared auth/cart/snackbar/confirmation state |
| `src/pages/`, `src/components/` | Route-level coordination และ reusable UI |
| `src/utils/`, `src/locales/`, `src/styles/` | Stateless helpers, translations และ design/style roles |
| `src/test/`, `**/__tests__/` | Test infrastructure และ colocated behavior tests |

Dependency snapshot อ้างอิง `package-lock.json`: Vue 3.5.39, Vue Router **5.1.0**, Vuetify 4.1.2, Pinia 3.0.4, Vite 8.1.2 และ Vitest 4.1.9 ห้ามสันนิษฐานว่าเป็น Vue Router 4 จากคำอธิบายเก่า

## ใช้กับ Claude Code และโปรเจกต์ใหม่

- อ่าน [คู่มือ reuse และเพิ่ม feature](docs/REFERENCE.md)
- กฎทั่วไปที่นำไปปรับใช้ได้: [.ruler/vue-general.md](.ruler/vue-general.md)
- กฎ style ของ `.vue` ทุกไฟล์ (ทีมใช้ร่วมกัน): [.ruler/vue-sfc-style.md](.ruler/vue-sfc-style.md)
- กฎเฉพาะ repo นี้: [.ruler/bookstore.md](.ruler/bookstore.md)
- Entry point/commands สำหรับ agents: [.ruler/AGENTS.md](.ruler/AGENTS.md)

Baseline tag ที่กำหนดสำหรับ snapshot นี้คือ `vue-reference-v1.2.0` ใช้เป็นจุดอ้างอิง code/rules/tests ร่วมกัน ข้อจำกัดของ baseline อยู่ในหัวข้อ "ขอบเขตการตรวจ" ด้านล่างและใน [docs/REFERENCE.md](docs/REFERENCE.md)

## ขอบเขตการตรวจ

Baseline v1.2.0 ตรวจเมื่อ 2026-11-13 ผ่าน lint, type-check (application + specs), Vitest 46 files / 653 tests และ dev/prod builds รวมถึงเช็ค flow หลักในเบราว์เซอร์ด้วยมือ (login → list → detail → สั่งซื้อ → logout) ทุก push/PR รัน CI อัตโนมัติ (ผ่านบน GitHub Actions แล้ว)

Tests mock เฉพาะ API modules ใน integration flows และใช้ fake axios adapter สำหรับ client/API tests โดยไม่มี network จริง `npm run type-check` ตรวจทั้ง application และ spec files ยังไม่ได้ตรวจ live-backend flows, browser E2E, deployment จริง และ contrast ของ dark theme (axe ใน jsdom ปิด `color-contrast`; ต้องวัดในเบราว์เซอร์)
