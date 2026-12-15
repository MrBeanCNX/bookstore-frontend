// Setup กลางของ vitest (ตั้งใน vitest.config.ts -> setupFiles) — stub API ของ browser ที่ jsdom ไม่มี
// แต่ Vuetify เรียกใช้ตอน mount (ไม่งั้นจะ error "ResizeObserver is not defined" ฯลฯ)
import { vi } from 'vitest'
import { http } from '@/api/client'

class ResizeObserverStub {
  observe () {}
  unobserve () {}
  disconnect () {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)

class IntersectionObserverStub {
  observe () {}
  unobserve () {}
  disconnect () {}
  takeRecords () { return [] }
}
vi.stubGlobal('IntersectionObserver', IntersectionObserverStub)

if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  })) as typeof window.matchMedia
}

// v-overlay (dialog/menu/snackbar) อ่านขนาด viewport จาก window.visualViewport ซึ่ง jsdom ไม่มี
vi.stubGlobal('visualViewport', {
  width: 1024,
  height: 768,
  scale: 1,
  offsetLeft: 0,
  offsetTop: 0,
  pageLeft: 0,
  pageTop: 0,
  addEventListener: () => {},
  removeEventListener: () => {}
})

// jsdom ไม่ implement scrollTo — Vuetify (overlay/scroll lock) เรียกตอนเปิด dialog
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

// เทสต์ใช้ axios client จริง (ไม่ mock @/api/client — mock ได้เฉพาะ api/modules/*) แต่ห้ามยิง network จริง:
// ค่าเริ่มต้นคือ adapter ที่ throw ทันทีถ้ามี request หลุดมา (เช่น ลืม mock โมดูล api) เทสต์ที่ต้องควบคุม
// response ของ client เองให้สลับ http.defaults.adapter เป็น fake adapter ของตัวเอง (ดู api/__tests__/client.spec.ts)
http.defaults.adapter = async (config) => {
  throw new Error(`Unexpected network request in a test: ${config.method?.toUpperCase()} ${config.url} — mock the api/modules/* function or set a fake http adapter`)
}
