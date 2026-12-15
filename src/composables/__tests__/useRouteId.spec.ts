// useRouteId ต้อง narrow param ให้เป็น string | undefined จริง (ไม่ cast) และคืน getter ที่ยังอ่านค่าสดเสมอ
// ใช้ router จริง (memory history) + component จริงที่เรียก useRouteId() ใน setup — ตรวจทั้ง injection
// context ของ useRoute() และการเปลี่ยน param ผ่าน navigation จริง ไม่ mock vue-router
import { describe, it, expect } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, RouterView } from 'vue-router'
import { useRouteId } from '../useRouteId'

// เรียก useRouteId ใน setup แล้วเก็บ getter ออกมาให้เทสต์ใช้ — คืน router เพื่อสั่ง navigate ต่อได้
async function mountProbe (name?: string) {
  let getId!: () => string | undefined
  const Probe = defineComponent({
    setup () {
      getId = useRouteId(name)
      return () => null
    }
  })
  // route ทั้งหมดใช้ component ตัวเดียวกัน: Vue Router จะใช้ instance เดิมซ้ำเมื่อ param เปลี่ยน
  // (สถานการณ์จริงของ /books/1 -> /books/2) ไม่ mount ใหม่ getter จึงต้องตามค่าใหม่เอง
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/books/:id', component: Probe },
      { path: '/books', component: Probe },
      { path: '/posts/:slug', component: Probe },
      { path: '/files/:id+', component: Probe }
    ]
  })
  const go = async (path: string) => {
    await router.push(path)
    await flushPromises()
  }
  await go('/books')
  const wrapper = mount({ render: () => h(RouterView) }, { global: { plugins: [router] } })
  await flushPromises()
  return { getId: () => getId(), go, wrapper }
}

describe('useRouteId', () => {
  it('returns the id when it is a string', async () => {
    const { getId, go } = await mountProbe()
    await go('/books/book-1')

    expect(getId()).toBe('book-1')
  })

  it('returns undefined for repeatable (array) params and missing params', async () => {
    const { getId, go } = await mountProbe()
    await go('/files/a/b')
    expect(getId()).toBeUndefined()

    await go('/books')
    expect(getId()).toBeUndefined()
  })

  it('supports a custom param name', async () => {
    const { getId, go } = await mountProbe('slug')
    await go('/posts/hello')

    expect(getId()).toBe('hello')
  })

  it('stays reactive through real navigation: the getter reads the current param on every call', async () => {
    const { getId, go } = await mountProbe()

    await go('/books/1')
    expect(getId()).toBe('1')
    await go('/books/2')
    expect(getId()).toBe('2')
    await go('/books')
    expect(getId()).toBeUndefined()
  })
})
