// เทสต์ตาราง route (routes.ts) — repo นี้ลงทะเบียน route "ด้วยมือ" (ไม่มี file-based routing) จึงมีเทสต์ที่กัน
// ความผิดพลาดที่เกิดบ่อยที่สุด: สร้างหน้าใหม่ใน src/pages แล้วลืมใส่ route / ตั้งชื่อซ้ำ / ลำดับผิด
import { describe, it, expect } from 'vitest'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRouter, createMemoryHistory, type RouteRecordRaw } from 'vue-router'
import { routes } from '../routes'

const stub = { render: () => null }

function flatten (list: RouteRecordRaw[]): RouteRecordRaw[] {
  return list.flatMap(route => [route, ...flatten(route.children ?? [])])
}
function stubbed (list: RouteRecordRaw[]): RouteRecordRaw[] {
  return list.map((route) => {
    const copy = { ...route } as Record<string, unknown>
    if ('component' in copy) copy.component = stub
    if (copy.children) copy.children = stubbed(copy.children as RouteRecordRaw[])
    return copy as unknown as RouteRecordRaw
  })
}

const router = createRouter({ history: createMemoryHistory(), routes: stubbed(routes) })
const resolveMeta = (path: string) => router.resolve(path).meta

describe('route table', () => {
  it('has unique route names', () => {
    const names = flatten(routes).map(route => route.name).filter(Boolean) as string[]

    expect(names.length).toBeGreaterThan(0)
    expect(new Set(names).size).toBe(names.length)
  })

  // ถ้าเพิ่ม src/pages/XxxPage.vue แต่ไม่ได้ใส่ใน routes.ts เทสต์นี้จะพัง
  it('registers every page component under src/pages', async () => {
    // vitest รันจาก root โปรเจกต์เสมอ (import.meta.url ใน jsdom ไม่ใช่ file:// จึงใช้ cwd แทน)
    const pagesDir = resolve(process.cwd(), 'src/pages')
    const pageFiles = readdirSync(pagesDir).filter(file => file.endsWith('.vue')).map(file => file.replace('.vue', ''))
    const routedNames = flatten(routes).map(route => route.name).filter(Boolean)

    for (const page of pageFiles) {
      expect(routedNames, `${page}.vue has no route named "${page}"`).toContain(page)
    }
  })

  // โหลด/คอมไพล์ทุกหน้าจริงครั้งแรกช้า (Vuetify ทั้งชุด) จึงให้เวลาเกินค่า default 5 วินาที
  it('every lazy-loaded component actually resolves (no broken import paths)', { timeout: 60_000 }, async () => {
    const loaders = flatten(routes)
      .map(route => route.component)
      .filter((component): component is () => Promise<unknown> => typeof component === 'function')

    expect(loaders.length).toBeGreaterThan(10)
    for (const load of loaders) {
      expect(await load()).toHaveProperty('default')
    }
  })

  // resolve() ไม่ตาม redirect จึงต้อง navigate จริงเพื่อดูปลายทาง
  it('"/" redirects to HomePage', async () => {
    await router.push('/')

    expect(router.currentRoute.value.name).toBe('HomePage')
  })
})

describe('route resolution', () => {
  it.each([
    ['/auth/login', 'LoginPage'],
    ['/home', 'HomePage'],
    ['/books', 'BooksPage'],
    ['/books/42', 'BookDetailPage'],
    ['/authors', 'AuthorsPage'],
    ['/authors/42', 'AuthorDetailPage'],
    ['/orders', 'OrdersPage'],
    ['/orders/new', 'OrderCreatePage'],
    ['/orders/42', 'OrderDetailPage'],
    ['/customers', 'CustomersPage'],
    ['/customers/42', 'CustomerDetailPage']
  ])('%s -> %s', (path, name) => {
    expect(router.resolve(path).name).toBe(name)
  })

  it('"/orders/new" is the create page, never an order whose id is "new"', () => {
    const resolved = router.resolve('/orders/new')

    expect(resolved.name).toBe('OrderCreatePage')
    expect(resolved.params.id).toBeUndefined()
  })

  it('passes the id param to detail routes', () => {
    expect(router.resolve('/books/abc-123').params.id).toBe('abc-123')
    expect(router.resolve({ name: 'OrderDetailPage', params: { id: 'o9' } }).path).toBe('/orders/o9')
  })

  it.each(['/nope', '/books/1/extra/deep', '/auth/unknown'])('unknown path %s falls through to the 404 page', (path) => {
    expect(router.resolve(path).name).toBe('NotFoundPage')
  })

  it('the 404 route is last, so it never shadows a real page', () => {
    const last = routes.at(-1)!

    expect(last.path).toContain('pathMatch')
  })
})

describe('route permissions (meta)', () => {
  it('login and 404 are public', () => {
    expect(resolveMeta('/auth/login').requiresAuth).toBeFalsy()
    expect(resolveMeta('/nope').requiresAuth).toBeFalsy()
  })

  it.each(['/home', '/books', '/books/1', '/authors', '/authors/1', '/orders', '/orders/new', '/orders/1', '/customers', '/customers/1'])(
    '%s requires login (inherited from the layout route)',
    (path) => {
      expect(resolveMeta(path).requiresAuth).toBe(true)
    }
  )

  it.each(['/customers', '/customers/1'])('%s requires admin', (path) => {
    expect(resolveMeta(path).requiresAdmin).toBe(true)
  })

  it.each(['/home', '/books', '/authors', '/orders', '/orders/new'])('%s does not require admin', (path) => {
    expect(resolveMeta(path).requiresAdmin).toBeFalsy()
  })
})
