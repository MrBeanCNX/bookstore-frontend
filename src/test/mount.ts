// helper กลางสำหรับเทสต์ component/page — mount พร้อม plugin ชุดเดียวกับแอปจริง (Vuetify, i18n, Pinia, Router)
// ใช้ locale 'en' เสมอ เพื่อให้ assertion อ่านข้อความภาษาอังกฤษได้ตรงๆ ไม่ผูกกับคำแปลไทย
import { mount, flushPromises, type ComponentMountingOptions } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createVuetify } from 'vuetify'
import { VApp } from 'vuetify/components'
import { defineComponent, h, nextTick, type Component } from 'vue'
import i18n from '@/plugins/i18n'
import { routes } from '@/router/routes'
import { stubRoutes } from './stubRoutes'
import { useAuthStore } from '@/stores/auth'
import type { Customer } from '@/api/modules/customers/customers.types'

// สร้าง router จำลองจาก routes.ts "ของจริง" (ชื่อ/path/meta/redirect ตรงกันเป๊ะ) โดยแทนที่ทุก component
// ด้วย stub (ดู stubRoutes) — ทำให้ router.push({ name: 'BookDetailPage', params }) ในเทสต์ถูกตรวจกับ route
// จริงเสมอ ถ้าเปลี่ยนชื่อ route แล้วลืมแก้หน้าที่อ้างอิง เทสต์จะพังทันที
export function createTestRouter (): Router {
  return createRouter({ history: createMemoryHistory(), routes: stubRoutes(routes) })
}

export function createTestPlugins (pinia: Pinia = createPinia(), router: Router = createTestRouter()) {
  setActivePinia(pinia)
  i18n.global.locale.value = 'en'
  return { pinia, router, vuetify: createVuetify() }
}

type MountOptions<T extends Component> = ComponentMountingOptions<T> & { pinia?: Pinia, router?: Router }

// mount component พร้อม plugin ครบชุด และ attach เข้า document.body เพื่อให้ overlay
// (dialog/snackbar/menu ที่ teleport ไป body) ถูก query เจอ — คืน wrapper พร้อม router/pinia ที่ใช้
export function mountWithPlugins<T extends Component> (component: T, options: MountOptions<T> = {} as never) {
  const { pinia: piniaOption, router: routerOption, ...rest } = options as MountOptions<T>
  const { pinia, router, vuetify } = createTestPlugins(piniaOption, routerOption)
  const globalOptions = (rest as { global?: { plugins?: unknown[] } }).global

  const wrapper = mount(component as never, {
    attachTo: document.body,
    ...(rest as object),
    global: {
      ...globalOptions,
      plugins: [vuetify, i18n, pinia, router, ...(globalOptions?.plugins ?? [])]
    }
  } as never)

  return Object.assign(wrapper, { router, pinia })
}

// mount ภายใต้ <v-app> — จำเป็นกับ component ที่ต้องมี layout (v-app-bar, v-navigation-drawer, v-main)
// และกับหน้าเต็มที่ใช้ v-container/v-main ใน flow จริง
export function mountInApp<T extends Component> (
  component: T,
  options: MountOptions<T> & { props?: Record<string, unknown> } = {} as never
) {
  const { props, slots, ...rest } = options as MountOptions<T> & { props?: Record<string, unknown> }
  const Wrapper = defineComponent({
    render: () => h(VApp, null, { default: () => h(component as never, props ?? {}, (slots ?? {}) as never) })
  })
  return mountWithPlugins(Wrapper, rest as never)
}

// mount หน้าเต็ม (page) แบบ "ล็อกอินเป็นใคร อยู่ที่ URL ไหน" — ตั้ง user ใน auth store และ push route ก่อน mount
// เพื่อให้ useRouteId()/useRoute() ของหน้าเห็น param ตั้งแต่ render แรก (เช่น path '/books/book-1')
// คืน wrapper ที่มี router/pinia แนบมาด้วย ใช้ตรวจ navigation และอ่าน store ได้
export async function mountPage<T extends Component> (
  component: T,
  { user = null, path, props, setup }: { user?: Customer | null, path?: string, props?: Record<string, unknown>, setup?: (pinia: Pinia) => void } = {}
) {
  const pinia = createPinia()
  const router = createTestRouter()
  useAuthStore(pinia).user = user
  // เตรียม store ก่อน mount (เช่น ใส่ของในตะกร้าเหมือนค่าที่ persist ค้างจาก session ก่อน)
  setup?.(pinia)
  if (path) {
    await router.push(path)
    await router.isReady()
  }
  const wrapper = mountWithPlugins(component, { pinia, router, props } as never)
  await flushPromises()
  return wrapper
}

export { flushPromises }

// ---- ตัวช่วยอ่าน/กระทำกับ DOM ที่ teleport ไป body (v-dialog / v-snackbar / v-menu) ----

export function bodyText () {
  return document.body.textContent ?? ''
}

export function query<T extends Element = HTMLElement> (selector: string) {
  return document.body.querySelector<T>(selector)
}

export function buttonByText (text: string) {
  return [...document.body.querySelectorAll('button')].find(button => button.textContent?.trim() === text) as HTMLButtonElement | undefined
}

export function buttonByIcon (icon: string) {
  return document.body.querySelector(`.${icon}`)?.closest('button') as HTMLButtonElement | null
}

// พิมพ์ค่าลง input (ตาม selector) แล้วรอ Vue อัปเดต — ใช้กับ v-text-field ใน dialog
export async function typeInto (selector: string, value: string) {
  const input = query<HTMLInputElement>(selector)
  if (!input) throw new Error(`typeInto: ${selector} not found`)
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

export function inputValue (selector: string) {
  return query<HTMLInputElement>(selector)?.value
}

// ล้าง DOM ที่ค้างจากเทสต์ก่อนหน้า (overlay ที่ teleport ไว้) — เรียกใน afterEach
export function resetBody () {
  document.body.innerHTML = ''
}

export function t (key: string, params?: Record<string, unknown>) {
  return i18n.global.t(key, params ?? {})
}
