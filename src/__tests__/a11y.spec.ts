// ตรวจ accessibility อัตโนมัติด้วย axe-core กับ component/หน้าหลักที่ mount จริงใน jsdom
// ข้อจำกัด: jsdom ไม่คำนวณ layout/สีจริง จึงปิดกฎ color-contrast (ต้องตรวจด้วย axe DevTools/Lighthouse ในเบราว์เซอร์)
// และไม่แทนการทดสอบด้วย screen reader/คีย์บอร์ดจริง
import { describe, it, expect, vi, afterEach } from 'vitest'
import axe from 'axe-core'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, mountInApp, mountPage, resetBody, flushPromises } from '@/test/mount'
import BookCard from '@/components/cards/BookCard.vue'
import AuthorCard from '@/components/cards/AuthorCard.vue'
import EntityCard from '@/components/cards/EntityCard.vue'
import TopBar from '@/components/layouts/TopBar.vue'
import LoginPage from '@/pages/LoginPage.vue'
import BookFormDialog from '@/components/dialogs/forms/BookFormDialog.vue'
import { makeBook, makeAuthor, makeCustomer } from '@/test/fixtures'

vi.mock('@/api/modules/auth/auth.api', () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getMe: vi.fn(), updateMe: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))
vi.mock('@/api/modules/authors/authors.api', () => ({ getAuthors: vi.fn().mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 } }), getAuthor: vi.fn() }))

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  resetBody()
})

async function violations () {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } }
  })
  return result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.html.slice(0, 120)).join(' | ')}`)
}

describe('accessibility (axe, WCAG 2.x A/AA, no color-contrast)', () => {
  // negative control: ถ้า harness นี้จับ icon button ที่ไม่มี label ไม่ได้ เทสต์ด้านล่างผ่านแบบไม่มีความหมาย
  it('detects an unlabelled icon button and an image without alt (harness sanity check)', async () => {
    document.body.innerHTML = '<main><button><i class="mdi mdi-delete"></i></button><img src="x.png"></main>'
    const found = (await violations()).map(v => v.split(':')[0])
    expect(found).toEqual(expect.arrayContaining(['button-name', 'image-alt']))
  })

  it('BookCard in admin mode (icon buttons are labelled, image has alt)', async () => {
    wrapper = mountWithPlugins(BookCard, { props: { book: makeBook({ image: 'https://example.com/a.png' }), admin: true } })
    expect(await violations()).toEqual([])
  })

  it('AuthorCard', async () => {
    wrapper = mountWithPlugins(AuthorCard, { props: { author: makeAuthor(), admin: true } } as never)
    expect(await violations()).toEqual([])
  })

  it('EntityCard with actions', async () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Title', subtitle: 'Sub', admin: true } } as never)
    expect(await violations()).toEqual([])
  })

  it('TopBar', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: makeCustomer(), title: 'Bookstore' } })
    await flushPromises()
    expect(await violations()).toEqual([])
  })

  it('LoginPage', async () => {
    wrapper = await mountPage(LoginPage, { path: '/auth/login' }) as unknown as VueWrapper
    expect(await violations()).toEqual([])
  })

  it('BookFormDialog (open)', async () => {
    wrapper = mountWithPlugins(BookFormDialog, { props: { modelValue: false } } as never)
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(await violations()).toEqual([])
  })
})
