// เทสต์ว่า logout และ session หมดอายุ ต้องล้างตะกร้าที่ persist ไว้ใน localStorage ทิ้งด้วย —
// กันคนถัดไปที่ login บนเครื่องเดียวกันเห็น/checkout ตะกร้าของคนก่อนหน้า
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../auth'
import { useCartStore } from '../cart'
import { login as loginApi, getMe, logout as logoutApi } from '@/api/modules/auth/auth.api'
import { AxiosError, type AxiosAdapter } from 'axios'
import { http, getAccessToken, setAccessToken } from '@/api/client'

vi.mock('@/api/modules/auth/auth.api', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn()
}))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))
// ไม่ mock @/api/client — ใช้ http/ตัวแปร token จริง แต่สลับ adapter เป็นตัวปลอม (ไม่ยิง network) ให้ตอบ
// /v1/auth/refresh ตามสคริปต์ของแต่ละเทสต์ (api/modules/* เท่านั้นที่ mock)
type Reply = { status: number, token?: string }
function fakeRefresh (reply: () => Promise<Reply>) {
  const adapter: AxiosAdapter = async (config) => {
    const { status, token } = await reply()
    const response = { data: { data: { accessToken: token } }, status, statusText: '', headers: {}, config }
    if (status >= 400) throw new AxiosError(`status ${status}`, 'ERR_BAD_REQUEST', config, undefined, response as never)
    return response as never
  }
  http.defaults.adapter = adapter
}
const refreshOk = (token: string) => async (): Promise<Reply> => ({ status: 200, token })

const book = { id: 'book-1', title: 'Some Title', price: 100, stock: 3 }

describe('useAuthStore session clearing', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('clears the cart on logout', async () => {
    vi.mocked(logoutApi).mockResolvedValue(undefined as never)
    const auth = useAuthStore()
    const cart = useCartStore()
    setAccessToken('token')
    cart.add(book)

    await auth.logout()

    expect(cart.items).toEqual([])
    expect(getAccessToken()).toBeNull()
  })

  it('clears the cart even when the logout API call fails', async () => {
    vi.mocked(logoutApi).mockRejectedValue(new Error('network down'))
    const auth = useAuthStore()
    const cart = useCartStore()
    cart.add(book)

    await auth.logout()

    expect(cart.items).toEqual([])
  })

  // clearSession() คือสิ่งที่ onAuthExpired handler (ลงทะเบียนใน router/index.ts) เรียกใช้
  it('clearSession clears user, token and cart', () => {
    const auth = useAuthStore()
    const cart = useCartStore()
    auth.user = { id: 'u1', name: 'X', role: 'customer' } as never
    setAccessToken('token')
    cart.add(book)

    auth.clearSession()

    expect(auth.user).toBeNull()
    expect(cart.items).toEqual([])
    expect(getAccessToken()).toBeNull()
  })

  // ตะกร้า persist ใน localStorage — ปิด browser โดยไม่ logout แล้วคนอื่น login ต่อ ต้องไม่เห็นตะกร้าเดิม
  it('login by a different user than the cart owner clears the cart', async () => {
    vi.mocked(loginApi).mockResolvedValue({ user: { id: 'u2', name: 'B', role: 'customer' } } as never)
    const auth = useAuthStore()
    const cart = useCartStore()
    cart.claim('u1')
    cart.add(book)

    await auth.login({ email: 'b@example.com', password: 'x' })

    expect(cart.items).toEqual([])
    expect(cart.ownerId).toBe('u2')
  })

  it('login by the same user keeps the cart, and fetchMe claims it too', async () => {
    vi.mocked(loginApi).mockResolvedValue({ user: { id: 'u1', name: 'A', role: 'customer' } } as never)
    const auth = useAuthStore()
    const cart = useCartStore()
    cart.claim('u1')
    cart.add(book)

    await auth.login({ email: 'a@example.com', password: 'x' })
    expect(cart.items).toHaveLength(1)

    vi.mocked(getMe).mockResolvedValue({ id: 'u3', name: 'C', role: 'customer' } as never)
    await auth.fetchMe()
    expect(cart.items).toEqual([])
    expect(cart.ownerId).toBe('u3')
  })
})

// bootstrap/fetchMe ที่เริ่มใน session เก่าและตอบกลับช้า (เช่น guard ยอมแพ้ที่ 5 วินาที แล้วผู้ใช้ login
// เป็นคนอื่นไปก่อน) ต้องไม่ไปเขียนทับ/ล้าง session ใหม่ — ใช้ deferred promise ควบคุมลำดับเอง ไม่ใช้เวลาจริง
describe('useAuthStore stale session work', () => {
  const userA = { id: 'u-a', name: 'A', role: 'admin' }
  const userB = { id: 'u-b', name: 'B', role: 'customer' }

  function deferred<T> () {
    let resolve!: (value: T) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
    return { promise, resolve, reject }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(loginApi).mockResolvedValue({ user: userB } as never)
  })

  it('a stale getMe success does not replace the user, role or cart owner of a newer login', async () => {
    const me = deferred<unknown>()
    fakeRefresh(refreshOk('token-a'))
    vi.mocked(getMe).mockReturnValue(me.promise as never)
    const auth = useAuthStore()
    const cart = useCartStore()

    const bootstrap = auth.bootstrap()
    await vi.waitFor(() => expect(getMe).toHaveBeenCalled())
    await auth.login({ email: 'b@example.com', password: 'x' })
    cart.add(book)
    me.resolve(userA)
    await bootstrap

    expect(auth.user).toEqual(userB)
    expect(auth.isAdmin).toBe(false)
    expect(cart.ownerId).toBe('u-b')
    expect(cart.items).toHaveLength(1)
  })

  it('a stale bootstrap failure does not clear the user of a newer login', async () => {
    const me = deferred<unknown>()
    fakeRefresh(refreshOk('token-a'))
    vi.mocked(getMe).mockReturnValue(me.promise as never)
    const auth = useAuthStore()

    const bootstrap = auth.bootstrap()
    await vi.waitFor(() => expect(getMe).toHaveBeenCalled())
    await auth.login({ email: 'b@example.com', password: 'x' })
    me.reject(new Error('boom'))
    await bootstrap

    expect(auth.user).toEqual(userB)
  })

  it('a stale refresh failure does not clear the user of a newer login', async () => {
    const refresh = deferred<Reply>()
    fakeRefresh(() => refresh.promise)
    const auth = useAuthStore()

    const bootstrap = auth.bootstrap()
    await auth.login({ email: 'b@example.com', password: 'x' })
    refresh.resolve({ status: 401 }) // refresh ของ session เก่า fail ทีหลัง
    await bootstrap

    expect(auth.user).toEqual(userB)
  })

  it('stale work does not bring a session back after clearSession', async () => {
    const me = deferred<unknown>()
    fakeRefresh(refreshOk('token-a'))
    vi.mocked(getMe).mockReturnValue(me.promise as never)
    const auth = useAuthStore()
    const cart = useCartStore()

    const bootstrap = auth.bootstrap()
    await vi.waitFor(() => expect(getMe).toHaveBeenCalled())
    auth.clearSession()
    me.resolve(userA)
    await bootstrap

    expect(auth.user).toBeNull()
    expect(cart.ownerId).toBeNull()
  })

  it('a stale fetchMe is ignored too', async () => {
    const me = deferred<unknown>()
    vi.mocked(getMe).mockReturnValue(me.promise as never)
    const auth = useAuthStore()

    const pending = auth.fetchMe()
    await auth.login({ email: 'b@example.com', password: 'x' })
    me.resolve(userA)
    await pending

    expect(auth.user).toEqual(userB)
  })

  // กรณีที่ session เก่ายังเป็น session ปัจจุบันอยู่ (ไม่มีใคร login/clear ระหว่างรอ) ต้องทำงานเหมือนเดิม
  // — รวมถึง late recovery ที่ guard timeout ไปแล้วแต่ยังไม่มี session ใหม่
  it('bootstrap with no newer session still restores the user late', async () => {
    const me = deferred<unknown>()
    fakeRefresh(refreshOk('token-a'))
    vi.mocked(getMe).mockReturnValue(me.promise as never)
    const auth = useAuthStore()

    const bootstrap = auth.bootstrap()
    await vi.waitFor(() => expect(getMe).toHaveBeenCalled())
    expect(auth.user).toBeNull()
    me.resolve(userA)
    await bootstrap

    expect(auth.user).toEqual(userA)
    expect(auth.isAdmin).toBe(true)
  })

  it('bootstrap with no newer session leaves the user logged out when refresh fails', async () => {
    fakeRefresh(async () => ({ status: 401 }))
    const auth = useAuthStore()
    auth.user = userA as never

    await auth.bootstrap()

    expect(auth.user).toBeNull()
  })
})
