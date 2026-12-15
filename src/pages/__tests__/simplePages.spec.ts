// เทสต์หน้าที่เหลือ: LoginPage (flow login + redirect ปลอดภัย), HomePage, NotFoundPage
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeCustomer, admin, customer } from '@/test/fixtures'
import LoginPage from '../LoginPage.vue'
import HomePage from '../HomePage.vue'
import NotFoundPage from '../NotFoundPage.vue'
import { login } from '@/api/modules/auth/auth.api'
import { useAuthStore } from '@/stores/auth'
import { useSnackbarStore } from '@/stores/snackbar'

vi.mock('@/api/modules/auth/auth.api', () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getMe: vi.fn(), updateMe: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))

type Wrapper = VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }
let wrapper: Wrapper

afterEach(() => {
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('LoginPage', () => {
  async function mountLogin (path = '/auth/login') {
    wrapper = await mountPage(LoginPage, { path }) as Wrapper
    return wrapper
  }
  async function submit (email: string, password: string) {
    await wrapper.find('#email').setValue(email)
    await wrapper.find('#password').setValue(password)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  it('renders the title, both fields and the submit button', async () => {
    await mountLogin()

    expect(wrapper.text()).toContain(t('LOGIN_TITLE'))
    expect(wrapper.find('#email').attributes('type')).toBe('email')
    expect(wrapper.find('#password').attributes('type')).toBe('password')
    expect(wrapper.find('button[type=submit]').text()).toBe(t('LOGIN_SUBMIT'))
  })

  it('blocks submit and shows required errors when empty', async () => {
    await mountLogin()
    await submit('', '')

    expect(login).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(t('LOGIN_EMAIL_REQUIRED'))
    expect(wrapper.text()).toContain(t('LOGIN_PASSWORD_REQUIRED'))
  })

  it('rejects a malformed email', async () => {
    await mountLogin()
    await submit('not-an-email', 'secret')

    expect(login).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(t('LOGIN_EMAIL_INVALID'))
  })

  it('logs in with the typed credentials, stores the user and goes Home by default', async () => {
    vi.mocked(login).mockResolvedValue({ user: customer, accessToken: 't' } as never)
    await mountLogin()

    await submit('alice@example.com', 'secret')

    expect(login).toHaveBeenCalledWith({ email: 'alice@example.com', password: 'secret' })
    expect(useAuthStore(wrapper.pinia).user).toEqual(customer)
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('HomePage'))
  })

  it('returns to the page in ?redirect= after login', async () => {
    vi.mocked(login).mockResolvedValue({ user: customer, accessToken: 't' } as never)
    await mountLogin('/auth/login?redirect=/orders/o1')

    await submit('alice@example.com', 'secret')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.fullPath).toBe('/orders/o1'))
  })

  it.each(['https://evil.com', '//evil.com'])('ignores the unsafe ?redirect=%s and goes Home', async (target) => {
    vi.mocked(login).mockResolvedValue({ user: customer, accessToken: 't' } as never)
    await mountLogin(`/auth/login?redirect=${encodeURIComponent(target)}`)

    await submit('alice@example.com', 'secret')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('HomePage'))
  })

  it('shows the server message in an error snackbar and stays on the page when login fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(login).mockRejectedValue(new Error('Invalid credentials'))
    await mountLogin()

    await submit('alice@example.com', 'wrong')

    expect(useSnackbarStore(wrapper.pinia).type).toBe('error')
    expect(useSnackbarStore(wrapper.pinia).message).toContain('Invalid credentials')
    expect(useAuthStore(wrapper.pinia).isAuthenticated).toBe(false)
    expect(wrapper.router.currentRoute.value.name).toBe('LoginPage')
  })

  it('shows a loading state on the button while the request is in flight, then clears it', async () => {
    let finish!: (value: unknown) => void
    vi.mocked(login).mockReturnValue(new Promise((resolve) => { finish = resolve }) as never)
    await mountLogin()

    await submit('alice@example.com', 'secret')
    expect(wrapper.find('button[type=submit]').classes()).toContain('v-btn--loading')

    finish({ user: customer, accessToken: 't' })
    await flushPromises()
    expect(wrapper.find('button[type=submit]').classes()).not.toContain('v-btn--loading')
  })
})

describe('HomePage', () => {
  async function mountHome (user = customer) {
    wrapper = await mountPage(HomePage, { user }) as Wrapper
    return wrapper
  }
  const tileLinks = () => wrapper.findAll('a').map(a => a.attributes('href'))

  it('greets the user by name', async () => {
    await mountHome(makeCustomer({ name: 'Bean' }))

    expect(wrapper.text()).toContain(t('HOME_GREETING', { name: 'Bean' }))
    expect(wrapper.text()).toContain(t('HOME_SUBTITLE'))
  })

  it('offers Books / Authors / Orders shortcuts to a customer', async () => {
    await mountHome(customer)

    expect(tileLinks()).toEqual(['/books', '/authors', '/orders'])
  })

  it('adds the Customers shortcut for an admin', async () => {
    await mountHome(admin)

    expect(tileLinks()).toEqual(['/books', '/authors', '/orders', '/customers'])
    expect(wrapper.text()).toContain(t('NAV_CUSTOMERS'))
  })
})

describe('NotFoundPage', () => {
  it('shows the 404 message and a way home', async () => {
    wrapper = await mountPage(NotFoundPage) as Wrapper

    expect(wrapper.text()).toContain('404')
    expect(wrapper.text()).toContain(t('NOT_FOUND_TITLE'))
    expect(wrapper.text()).toContain(t('NOT_FOUND_DESC'))
  })

  it('the home button navigates to HomePage', async () => {
    wrapper = await mountPage(NotFoundPage, { path: '/nowhere/at/all' }) as Wrapper
    expect(wrapper.router.currentRoute.value.name).toBe('NotFoundPage')

    await wrapper.find('button').trigger('click')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('HomePage'))
  })
})
