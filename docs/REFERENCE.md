# นำ reference ไปใช้กับ Vue project อื่น

## วิธีเริ่มกับ Claude Code

ใช้ tag `vue-reference-v1.2.0` เป็น snapshot อ้างอิง และให้ Claude อ่าน `README.md`, `.ruler/vue-general.md`, `.ruler/vue-sfc-style.md` กับไฟล์ตัวอย่างที่เกี่ยวข้องก่อน เริ่มจากตรวจ stack และ architecture ของ target repository เสมอ

ตัวอย่าง prompt ที่ปรับใช้ได้:

> ใช้ Bookstore ที่ tag vue-reference-v1.2.0 เป็น architecture reference อ่านกฎทั่วไปและตัวอย่าง API/list/detail/tests ที่เกี่ยวข้องก่อน ตรวจ package.json, lockfile, routing, backend contract และ rules ของ target project แล้วเสนอ mapping ที่สอดคล้องกับของเดิม อย่านำ Bookstore domains, auth protocol, response envelope, locale, theme หรือ URL ไปกำหนดเป็นข้อบังคับของ target project ทำงานตามขอบเขตที่ฉันระบุและรัน checks ของ target project

ถ้าจะเริ่ม repo ใหม่ ให้คัดลอกเฉพาะ patterns และกฎทั่วไปที่เลือกใช้ สร้าง project-specific rules ใหม่ แล้ว regenerate agent files ด้วย tooling ที่ target project เลือก การใช้ Ruler และ Vuetify MCP เป็นทางเลือกของ repo นี้ ไม่ใช่ requirement ของ Vue ทุกโปรเจกต์

## แยกสิ่งที่ reuse ได้กับสิ่งที่ต้องตัดสินใจใหม่

| เรื่อง | Pattern ที่ศึกษาได้ | สิ่งที่ต้องตรวจ/ปรับใน target project |
| --- | --- | --- |
| Layer boundaries | page → composable/store → API module → transport | ชื่อ domains, directory layout และ framework conventions |
| API types | derive requests/responses จาก generated contract | schema generator, URL และ backend contract จริง |
| Mapper | เปลี่ยนเฉพาะ shape/semantic ที่จำเป็น | numeric strings, nested fields, envelope และ casing จริง |
| Auth | invalidate async work ข้าม session | cookie/Bearer/OAuth/SSR และ backend authorization |
| List/detail | reactive params, abort, stale-response guards, URL state | query keys, defaults, debounce, pagination contract |
| Shared state | stores เมื่อ consumers ใช้ state เดียวกัน | persistence, ownership และ lifecycle ที่ product ต้องการ |
| Mutations | capture identity, scope confirmations, reconcile concurrent edits | optimistic/pessimistic policy และสิทธิ์ของ backend |
| UI | props/events, named handlers, locale resources | Vuetify version, design system, locale/font/theme |
| Tests | real internal integration + controlled external boundary | runner, rendering environment, mocks และ E2E requirements |

Bookstore-specific decisions เช่น `/api/v1`, camelCase, refresh cookie, cart ownership, Thai/English, Sarabun, manual routes, auto-import และการใช้ axios instance เดียว ต้องมีเหตุผลของ target project รองรับก่อนนำไปใช้ Vue Router ใน snapshot นี้เป็น 5.1.0; ตรวจ version ของ target project และอย่านำ generated router plugin/config ไปคัดลอกโดยไม่ตรวจ dependency

ไม่คัดลอก `.git/`, `node_modules/`, build output, generated schema/declarations, deployment env values หรือ `.claude/settings.local.json` ไปเป็น defaults ของโปรเจกต์ใหม่ Lockfile ของ target project ต้องสอดคล้องกับ dependencies ที่เลือกจริง

## ตัวอย่างที่ควรอ่าน

| ต้องการศึกษา | ไฟล์อ้างอิง |
| --- | --- |
| API ที่ไม่ต้อง mapper | `src/api/modules/authors/authors.api.ts`, `authors.types.ts` |
| API ที่ต้อง mapper | `src/api/modules/books/books.api.ts`, `books.types.ts`, `books.mapper.ts` |
| List และ URL state | `src/pages/BooksPage.vue`, `src/composables/useBooks.ts`, `useListQuery.ts` |
| Reactive detail | `src/pages/BookDetailPage.vue`, `src/composables/useBook.ts`, `useRouteId.ts` |
| Scoped confirmation | `src/composables/useRouteScopedConfirm.ts`, detail page handlers |
| Session races | `src/stores/auth.ts`, `src/api/client.ts` และ tests ของทั้งสอง |
| Cart/async reconciliation | `src/stores/cart.ts`, `src/pages/OrderCreatePage.vue` และ tests ของทั้งสอง |
| Test helpers | `src/test/mount.ts`, `setup.ts`, `fixtures.ts`, `stubRoutes.ts` |

## เพิ่ม feature ใน Bookstore

1. ตรวจ backend OpenAPI แล้วรัน `npm run generate:types` หาก contract เปลี่ยน สร้าง `<domain>.types.ts` ที่ derive จาก schema ทั้ง request และ response ไม่ใช้ `as` เพื่อซ่อน contract mismatch
2. เพิ่ม `<domain>.api.ts` เป็น named exports ใช้ client กลางและ `handleCall`; รองรับ signal เมื่อมี request ที่ต้อง cancel เพิ่ม mapper เฉพาะเมื่อมี transform จริง
3. เพิ่ม list/detail composable สำหรับ state ของแต่ละ call site ใช้ reactive getter สำหรับ detail id, abort/stale guards และ scope cleanup ใช้ store เมื่อหลาย consumers ต้องแก้ state ก้อนเดียวกันจริง
4. เพิ่ม page แล้ว register route ใน `src/router/routes.ts` ตั้ง auth/admin meta ตาม backend เพิ่ม sidebar/shortcut เฉพาะที่ product ต้องการ
5. เพิ่ม locale keys ในทั้ง `en.json` และ `th.json`; แยก reusable UI เมื่อมี boundary ที่ชัดเจน และใช้ named script handlers สำหรับ business logic/events
6. สำหรับ list ที่แชร์ URL ให้ประกาศ schema ใน `useListQuery` ส่ง refs เข้า list composable และ reset page ใน composable สำหรับ detail confirmation ให้ capture target id และใช้ scoped confirmation
7. เพิ่ม behavior tests ถ้ามี network, routing, shared state หรือ async risk ให้ควบคุม promises/timers และทดสอบ response เก่า, input หาย, navigation/unmount, session เปลี่ยน และ concurrent edits ตามความเสี่ยงของ feature
8. ให้ Vite สแกน exports/components ใหม่ด้วย build/dev ก่อน type-check จากนั้นรัน lint, type-check, tests และ build ที่เกี่ยวข้อง ตรวจ diff รวม generated globals ที่ tooling อัปเดตตามจริง

อย่าขยาย scope ไป refactor domains อื่นเพียงเพราะตัวอย่างมีโครงสร้างคล้ายกัน งานแก้ rules อยู่ใน `.ruler/` แล้วรัน `npm run mcp` เพื่อกระจายไปยัง agent files

## Baseline และข้อจำกัดที่ต้องคงไว้ในคำอธิบาย

- `useListQuery` ใช้ refs เป็น source of truth โดยตั้งใจ Known limitation: back/forward ที่เปลี่ยน search/page พร้อมกันอาจ reset page เป็น 1
- `npm run type-check` ตรวจ application ด้วย `tsconfig.app.json` และตรวจ spec files ด้วย `tsconfig.vitest.json` แยกกัน (mocks ที่ใช้วนกับหลาย API ใช้ loose mock type โดยตั้งใจ)
- Generated OpenAPI schema ต้องสร้างจาก backend ของผู้ใช้ fresh clone ยังไม่ได้รับรองแบบ end-to-end กับ backend ที่เตรียมใหม่
- Tests ปัจจุบันไม่ยืนยัน browser layout, cookie behavior กับ backend สด, production deployment หรือ accessibility ทั้งแอป
- Dark theme มีพาเลตต์ของตัวเองแต่ยังไม่ได้วัด contrast ratio; axe-core ใน jsdom ครอบคลุมชื่อ/alt/role แต่ไม่ครอบคลุมสี ลำดับ Tab/focus และ screen reader จริง
- ภาษา (locale) ยังไม่ถูกจำข้ามการโหลดใหม่ (theme จำแล้วผ่าน `preferences` store)
- ตัวเลข test และผล gate ล่าสุดดูที่ CI และ README; Known limitations ทั้งหมดอยู่ในหัวข้อนี้

ก่อนสร้าง baseline ใหม่ ให้รัน checks กับ snapshot ที่จะ tag, ปิดหรือระบุ findings ที่ยังเหลือ, commit source/rules/docs ที่เกี่ยวข้อง และสร้าง tag ใหม่โดยไม่ย้าย tag เดิม
