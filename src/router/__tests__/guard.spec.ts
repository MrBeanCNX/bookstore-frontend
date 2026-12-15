// เทสต์ navigation guard ของ router/index.ts — ใช้ router จริง + auth store จริง + axios client จริง
//  - routes: ใช้ production route records จริงจาก ../routes (ชื่อ/path/meta/redirect/inherit meta ตามจริง)
//    แทนที่เฉพาะ component ด้วย stub (ไม่ต้อง compile .vue จริง) ผ่าน stubRoutes
//  - ชั้น network: ไม่ mock @/api/client — ใช้ http จริงแต่สลับ adapter เป็นตัวปลอมที่ตอบตามสคริปต์
//    (ไม่ยิง network จริง) เพื่อควบคุม /v1/auth/refresh ของ bootstrap ได้เอง; mock เฉพาะ api/modules/*
// bootstrap state เป็น module-level ใน router/index.ts จึงต้อง vi.resetModules() + import ใหม่ทุกเทสต์
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosAdapter } from 'axios'
import { stubRoutes } from '@/test/stubRoutes'

vi.mock('../routes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../routes')>()
  return { routes: stubRoutes(actual.routes) }
})
vi.mock('@/api/modules/auth/auth.api', () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getMe: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))

const admin = { id: 'u1', name: 'Admin', role: 'admin' }
const customer = { id: 'u2', name: 'Customer', role: 'customer' }

const refreshOk = (token: string) => ({ status: 200, data: { data: { accessToken: token } } })

// โหลด module ใหม่ทั้งชุด (router + store + client) เพื่อให้ bootstrap state สะอาด
// หมายเหตุ: vi.mock ไม่ถูกสร้างใหม่ตอน resetModules (vi.fn ตัวเดิมถูกใช้ซ้ำ) จึงต้อง clearAllMocks เอง
//   'none' = refresh ตอบ 401 (ไม่มี cookie), 'hang' = refresh ค้างจนกว่าจะเรียก finishRefresh() — ใช้จำลอง backend ช้า
async function setup (session: 'none' | 'hang' | typeof admin | typeof customer) {
  vi.resetModules()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  const client = await import('@/api/client')
  const authApi = await import('@/api/modules/auth/auth.api')

  const calls: string[] = []
  // หลัง bootstrap สำเร็จแล้ว สั่งให้ refresh ครั้งถัดไป fail ได้ (breakRefresh) เพื่อจำลอง refresh token หมดอายุกลาง session
  let refreshFails = session === 'none'
  let finishRefresh: (token: string) => void = () => {}
  const hung = new Promise<ReturnType<typeof refreshOk>>((resolve) => {
    finishRefresh = token => resolve(refreshOk(token))
  })
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config.url ?? '')
    const reply = config.url === '/v1/auth/refresh'
      ? (refreshFails ? { status: 401, data: undefined } : session === 'hang' ? await hung : refreshOk('token'))
      : { status: 401, data: undefined }
    const response = { data: reply.data, status: reply.status, statusText: '', headers: {}, config }
    if (reply.status >= 400) throw new AxiosError(`status ${reply.status}`, 'ERR_BAD_REQUEST', config, undefined, response as never)
    return response as never
  }
  client.http.defaults.adapter = adapter

  if (session === 'hang') vi.mocked(authApi.getMe).mockResolvedValue(customer as never)
  else if (session !== 'none') vi.mocked(authApi.getMe).mockResolvedValue(session as never)

  const { default: router } = await import('../index')
  const { useAuthStore } = await import('@/stores/auth')
  const refreshCalls = () => calls.filter(url => url === '/v1/auth/refresh').length
  return { router, auth: useAuthStore(), client, authApi, refreshCalls, breakRefresh: () => { refreshFails = true }, finishRefresh: (token: string) => finishRefresh(token) }
}

// เริ่ม navigation ไป /books ด้วย fake timers แล้วปล่อยให้ guard วิ่งไปจนถึงจุดที่ตั้ง timer 5 วินาทีแล้ว
// (router ใช้หลาย microtask ก่อนเข้า guard — ถ้า advance เวลาเร็วไป timer จะยังไม่ถูกสร้าง)
async function startSlowNavigation (router: { push: (to: string) => Promise<unknown> }) {
  vi.useFakeTimers()
  const navigation = router.push('/books')
  for (let i = 0; i < 5; i++) await vi.advanceTimersByTimeAsync(0)
  // ห่อด้วย object: ถ้า return promise ตรงๆ จาก async function จะถูก await ต่อจนจบ navigation (ซึ่งยังไม่จบ)
  return { navigation }
}

describe('router guard', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/')
  })
  afterEach(() => vi.useRealTimers())

  it('lets an authenticated user through to a protected page', async () => {
    const { router } = await setup(customer)
    await router.push('/books')

    expect(router.currentRoute.value.name).toBe('BooksPage')
  })

  it('redirects an anonymous user to login and remembers the destination', async () => {
    const { router } = await setup('none')
    await router.push('/books/42?tab=1')

    expect(router.currentRoute.value.name).toBe('LoginPage')
    expect(router.currentRoute.value.query.redirect).toBe('/books/42?tab=1')
  })

  it('lets anonymous users open public pages (login, 404)', async () => {
    const { router } = await setup('none')

    await router.push('/auth/login')
    expect(router.currentRoute.value.name).toBe('LoginPage')

    await router.push('/does/not/exist')
    expect(router.currentRoute.value.name).toBe('NotFoundPage')
  })

  it('sends a non-admin away from admin-only pages to Home', async () => {
    const { router } = await setup(customer)
    await router.push('/customers')

    expect(router.currentRoute.value.name).toBe('HomePage')
  })

  it('lets an admin into admin-only pages', async () => {
    const { router } = await setup(admin)
    await router.push('/customers')

    expect(router.currentRoute.value.name).toBe('CustomersPage')
  })

  it('bounces a logged-in user away from /auth/login to Home by default', async () => {
    const { router } = await setup(customer)
    await router.push('/auth/login')

    expect(router.currentRoute.value.name).toBe('HomePage')
  })

  it('bounces a logged-in user from login to a safe ?redirect target', async () => {
    const { router } = await setup(customer)
    await router.push('/auth/login?redirect=/books')

    expect(router.currentRoute.value.name).toBe('BooksPage')
  })

  it('ignores an unsafe ?redirect (open redirect) and goes Home', async () => {
    const { router } = await setup(customer)
    await router.push({ name: 'LoginPage', query: { redirect: 'https://evil.com' } })

    expect(router.currentRoute.value.name).toBe('HomePage')
  })

  it('runs bootstrap only once across many navigations', async () => {
    const { router, refreshCalls } = await setup(customer)
    await router.push('/books')
    await router.push('/home')
    await router.push('/books/1')

    expect(refreshCalls()).toBe(1)
  })

  describe('when bootstrap is slow', () => {
    // setup() (dynamic import) ต้องทำก่อน useFakeTimers() ไม่งั้นการโหลด module จะค้าง
    it('gives up after 5s and treats the user as logged out', async () => {
      const { router } = await setup('hang')
      const { navigation } = await startSlowNavigation(router)

      await vi.advanceTimersByTimeAsync(4999)
      expect(router.currentRoute.value.name).not.toBe('LoginPage')

      // รอแค่ครั้งเดียว: redirect ไป LoginPage วิ่งเข้า guard อีกรอบ แต่ต้องไม่รอ bootstrap ซ้ำ
      await vi.advanceTimersByTimeAsync(1)
      await navigation

      expect(router.currentRoute.value.name).toBe('LoginPage')
      expect(router.currentRoute.value.query.redirect).toBe('/books')
    })

    it('brings the user back from login if the session recovers late', async () => {
      const { router, finishRefresh } = await setup('hang')
      const { navigation } = await startSlowNavigation(router)

      await vi.advanceTimersByTimeAsync(5000)
      await navigation
      expect(router.currentRoute.value.name).toBe('LoginPage')

      finishRefresh('token')
      await vi.advanceTimersByTimeAsync(0)
      await vi.advanceTimersByTimeAsync(0)

      expect(router.currentRoute.value.name).toBe('BooksPage')
    })
  })
})

// handler ถูกลงทะเบียนใน router/index.ts และถูกเรียกโดย client จริงเมื่อ refresh token ใช้ไม่ได้แล้ว — จำลองด้วย
// request ที่โดน 401 แล้ว refresh ก็ fail (ไม่ได้เรียก handler ตรงๆ)
describe('onAuthExpired handler', () => {
  it('clears the session and sends the user to login, remembering the current page', async () => {
    const { router, auth, client, breakRefresh } = await setup(customer)
    await router.push('/books/7')
    expect(auth.isAuthenticated).toBe(true)

    breakRefresh()
    await expect(client.http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 } })
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('LoginPage'))

    expect(auth.isAuthenticated).toBe(false)
    expect(client.getAccessToken()).toBeNull()
    expect(router.currentRoute.value.query.redirect).toBe('/books/7')
  })

  it('does not nest redirect when already on the login page', async () => {
    const { router, client } = await setup('none')
    await router.push('/auth/login?redirect=/books')

    client.setAccessToken('some-token') // ต้องมี session ถึงจะลอง refresh (แล้ว fail) ได้
    await expect(client.http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 } })
    await vi.waitFor(() => expect(router.currentRoute.value.query.redirect).toBeUndefined())

    expect(router.currentRoute.value.name).toBe('LoginPage')
  })
})

// bootstrap ที่ค้างจน guard ยอมแพ้ แล้วผู้ใช้ login เป็นคนอื่นก่อน — เมื่อ bootstrap เก่าตอบกลับทีหลัง ต้องไม่
// ทับทั้ง token และ identity ของคนที่ login ใหม่ (ทดสอบแบบ end-to-end ผ่าน guard + store + client จริง)
describe('bootstrap that outlives its session', () => {
  afterEach(() => vi.useRealTimers())

  it('does not replace the token or user of someone who logged in after the guard gave up', async () => {
    const { router, auth, authApi, client, finishRefresh } = await setup('hang')
    const { navigation } = await startSlowNavigation(router)
    await vi.advanceTimersByTimeAsync(5000)
    await navigation
    expect(router.currentRoute.value.name).toBe('LoginPage')

    // ผู้ใช้ B login สำเร็จ (loginApi จริงเรียก setAccessToken ให้ ที่นี่ mock ชั้น module จึงเรียกเอง)
    const userB = { id: 'u-b', name: 'B', role: 'customer' }
    vi.mocked(authApi.login).mockImplementation(async () => {
      client.setAccessToken('token-b')
      return { user: userB } as never
    })
    await auth.login({ email: 'b@example.com', password: 'x' })

    // refresh ของ bootstrap เก่า (ฝั่ง A) ตอบกลับสำเร็จทีหลัง
    finishRefresh('token-a')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(0)

    expect(client.getAccessToken()).toBe('token-b')
    expect(auth.user).toEqual(userB)
    expect(vi.mocked(authApi.getMe)).not.toHaveBeenCalled()
  })
})
