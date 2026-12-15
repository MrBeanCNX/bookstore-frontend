// เทสต์ SideBar / TopBar (component) + DefaultLayout / BlankLayout (ประกอบกันเป็นเปลือกของแอป)
// component ที่เป็น layout ของ Vuetify (v-app-bar, v-navigation-drawer, v-main) ต้องอยู่ใต้ <v-app> จึงใช้ mountInApp
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/plugins/i18n'
import {
  mountInApp, createTestRouter, bodyText, buttonByText, buttonByIcon, inputValue, typeInto, resetBody, flushPromises, t
} from '@/test/mount'
import SideBar from '../SideBar.vue'
import TopBar from '../TopBar.vue'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import BlankLayout from '@/layouts/BlankLayout.vue'
import ProfileFormDialog from '@/components/dialogs/forms/ProfileFormDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { useSnackbarStore } from '@/stores/snackbar'
import { updateMe, logout as logoutApi, getMe } from '@/api/modules/auth/auth.api'
import type { Customer } from '@/api/modules/customers/customers.types'

vi.mock('@/api/modules/auth/auth.api', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
  updateMe: vi.fn()
}))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))

const customer = { id: 'u1', name: 'Bean', email: 'bean@example.com', role: 'customer', phoneNumber: '0812345678' } as Customer
const admin = { ...customer, id: 'u0', name: 'Boss', role: 'admin' } as Customer

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  resetBody()
  i18n.global.locale.value = 'en'
  vi.clearAllMocks()
})

describe('SideBar', () => {
  const items = [
    { title: 'Home', icon: 'mdi-home', to: { name: 'HomePage' }, value: 'home' },
    { title: 'Books', icon: 'mdi-bookshelf', to: { name: 'BooksPage' }, value: 'books' }
  ]

  it('renders a nav entry per item with a link to its route', () => {
    wrapper = mountInApp(SideBar, { props: { items } })

    const links = wrapper.findAll('a.v-list-item')
    expect(links.map(link => link.text())).toEqual(['Home', 'Books'])
    expect(links.map(link => link.attributes('href'))).toEqual(['/home', '/books'])
  })

  it('renders the user header only when a user is given', () => {
    wrapper = mountInApp(SideBar, { props: { items } })
    expect(wrapper.text()).not.toContain('Bean')
    wrapper.unmount()

    wrapper = mountInApp(SideBar, { props: { items, user: { name: 'Bean', subtitle: 'admin' } } })
    expect(wrapper.text()).toContain('Bean')
    expect(wrapper.text()).toContain('admin')
  })

  it('renders an empty nav when there are no items', () => {
    wrapper = mountInApp(SideBar)

    expect(wrapper.findAll('a.v-list-item')).toHaveLength(0)
  })
})

describe('TopBar', () => {
  async function openMenu () {
    buttonByIcon('mdi-menu-down')!.click()
    await flushPromises()
  }

  it('shows the title and the profile name/email', () => {
    wrapper = mountInApp(TopBar, { props: { profile: customer, title: 'Bookstore' } })

    expect(wrapper.text()).toContain('Bookstore')
    expect(wrapper.text()).toContain('Bean')
    expect(wrapper.text()).toContain('bean@example.com')
  })

  it('hides the profile menu when there is no profile', () => {
    wrapper = mountInApp(TopBar, { props: { profile: null, title: 'Bookstore' } })

    expect(wrapper.find('.mdi-menu-down').exists()).toBe(false)
  })

  it('toggles the drawer model from the nav icon', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: customer, modelValue: false } })

    await wrapper.find('.v-app-bar-nav-icon').trigger('click')

    const topBar = wrapper.findComponent(TopBar)
    expect(topBar.emitted('update:modelValue')?.[0]).toEqual([true])
  })

  it('emits logout from the menu and closes it', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: customer } })
    await openMenu()

    expect(bodyText()).toContain(t('TOP_BAR_LOGOUT'))
    buttonByText(t('TOP_BAR_LOGOUT')) // (list-item ไม่ใช่ button) — คลิกที่ list item แทน
    ;[...document.body.querySelectorAll('.v-list-item')].find(el => el.textContent?.includes(t('TOP_BAR_LOGOUT')))!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(wrapper.findComponent(TopBar).emitted('logout')).toHaveLength(1)
  })

  it('emits editProfile from the menu', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: customer } })
    await openMenu()

    ;[...document.body.querySelectorAll('.v-list-item')].find(el => el.textContent?.includes(t('TOP_BAR_EDIT_PROFILE')))!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(wrapper.findComponent(TopBar).emitted('editProfile')).toHaveLength(1)
  })

  it('switches the app language from the TH / EN toggle', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: customer } })
    await openMenu()

    ;[...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === 'TH')!.click()
    await flushPromises()

    expect(i18n.global.locale.value).toBe('th')
  })
})

describe('BlankLayout', () => {
  it('renders a main area (the router-view host)', () => {
    wrapper = mountInApp(BlankLayout)

    expect(wrapper.find('main.v-main').exists()).toBe(true)
  })
})

describe('DefaultLayout', () => {
  async function mountLayout (user: Customer | null) {
    const pinia = createPinia()
    const router = createTestRouter()
    wrapper = mountInApp(DefaultLayout, { pinia, router })
    const auth = useAuthStore(pinia)
    auth.user = user
    await router.push('/home')
    await flushPromises()
    return { auth, router }
  }

  const navTitles = () => wrapper.findAll('nav a.v-list-item').map(a => a.text())

  it('shows Home / Books / Authors / Orders for a customer', async () => {
    await mountLayout(customer)

    expect(navTitles()).toEqual([t('NAV_HOME'), t('NAV_BOOKS'), t('NAV_AUTHORS'), t('NAV_ORDERS')])
  })

  it('adds the Customers entry for an admin', async () => {
    await mountLayout(admin)

    expect(navTitles()).toContain(t('NAV_CUSTOMERS'))
  })

  it('shows the signed-in user in the sidebar header', async () => {
    await mountLayout(admin)

    expect(wrapper.find('nav').text()).toContain('Boss')
    expect(wrapper.find('nav').text()).toContain('admin')
  })

  it('logout calls the API, clears the session and goes to the login page', async () => {
    vi.mocked(logoutApi).mockResolvedValue(undefined as never)
    const { auth, router } = await mountLayout(customer)

    buttonByIcon('mdi-menu-down')!.click()
    await flushPromises()
    ;[...document.body.querySelectorAll('.v-list-item')].find(el => el.textContent?.includes(t('TOP_BAR_LOGOUT')))!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(logoutApi).toHaveBeenCalled()
    expect(auth.isAuthenticated).toBe(false)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('LoginPage'))
  })

  describe('edit profile', () => {
    async function openProfileDialog () {
      buttonByIcon('mdi-menu-down')!.click()
      await flushPromises()
      ;[...document.body.querySelectorAll('.v-list-item')].find(el => el.textContent?.includes(t('TOP_BAR_EDIT_PROFILE')))!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await flushPromises()
    }

    it('opens the dialog prefilled with the current profile', async () => {
      await mountLayout(customer)
      await openProfileDialog()

      expect(bodyText()).toContain(t('PROFILE_EDIT_TITLE'))
      expect(inputValue('#profile-name')).toBe('Bean')
    })

    it('saves, refreshes the profile, shows a success snackbar and closes the dialog', async () => {
      vi.mocked(updateMe).mockResolvedValue(undefined as never)
      vi.mocked(getMe).mockResolvedValue({ ...customer, name: 'Bean Renamed' })
      const { auth } = await mountLayout(customer)
      await openProfileDialog()

      await typeInto('#profile-name', 'Bean Renamed')
      buttonByText(t('CONFIRM'))!.click()
      await flushPromises()

      expect(updateMe).toHaveBeenCalledWith({ name: 'Bean Renamed', phoneNumber: '0812345678' })
      expect(auth.user?.name).toBe('Bean Renamed')
      expect(useSnackbarStore().message).toBe(t('PROFILE_UPDATE_SUCCESS'))
      expect(useSnackbarStore().type).toBe('success')
      // dialog ปิดด้วย v-model (DOM ของ v-dialog ถูกถอดหลัง transition จบ ซึ่ง jsdom ไม่รัน จึงเช็คที่ model แทน)
      expect(wrapper.findComponent(ProfileFormDialog).props('modelValue')).toBe(false)
    })

    it('keeps the dialog open and shows an error snackbar when saving fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.mocked(updateMe).mockRejectedValue(new Error('server down'))
      await mountLayout(customer)
      await openProfileDialog()

      buttonByText(t('CONFIRM'))!.click()
      await flushPromises()

      expect(useSnackbarStore().type).toBe('error')
      expect(useSnackbarStore().message).toContain('server down')
      expect(wrapper.findComponent(ProfileFormDialog).props('modelValue')).toBe(true)
    })
  })
})
