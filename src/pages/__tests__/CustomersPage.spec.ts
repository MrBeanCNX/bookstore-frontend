// เทสต์หน้า Customers (v-data-table, admin เท่านั้นผ่าน router guard) — โครง CRUD เหมือน Books/Authors
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeCustomer, paginated, admin } from '@/test/fixtures'
import CustomersPage from '../CustomersPage.vue'
import CustomerFormDialog from '@/components/dialogs/forms/CustomerFormDialog.vue'
import { getCustomers, createCustomer, updateCustomer, deleteCustomer } from '@/api/modules/customers/customers.api'
import { useSnackbarStore } from '@/stores/snackbar'
import { useConfirmationStore } from '@/stores/confirmation'

vi.mock('@/api/modules/customers/customers.api', () => ({
  getCustomers: vi.fn(), getCustomer: vi.fn(), createCustomer: vi.fn(), updateCustomer: vi.fn(), deleteCustomer: vi.fn()
}))

const customers = [
  makeCustomer({ id: 'c1', name: 'Alice', email: 'alice@example.com' }),
  makeCustomer({ id: 'c2', name: 'Bob', email: 'bob@example.com', role: 'admin' })
]

let wrapper: VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }

async function mountCustomers () {
  wrapper = await mountPage(CustomersPage, { user: admin }) as typeof wrapper
  return wrapper
}

beforeEach(() => {
  vi.mocked(getCustomers).mockResolvedValue(paginated(customers))
})
afterEach(() => {
  vi.useRealTimers()
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('CustomersPage: table', () => {
  it('fetches 10 per page and renders a row per customer with a role chip and formatted date', async () => {
    await mountCustomers()

    expect(getCustomers).toHaveBeenCalledWith({ page: 1, limit: 10, search: undefined }, { signal: expect.any(AbortSignal) })
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Alice')
    expect(rows[0].text()).toContain('alice@example.com')
    expect(rows[0].text()).toContain(t('CUSTOMERS_ROLE_CUSTOMER'))
    expect(rows[1].text()).toContain(t('CUSTOMERS_ROLE_ADMIN'))
    expect(rows[0].text()).toContain('01 Jan 2026')
  })

  it('shows the empty text when there are no customers', async () => {
    vi.mocked(getCustomers).mockResolvedValue(paginated([]))
    await mountCustomers()

    expect(wrapper.text()).toContain(t('CUSTOMERS_EMPTY'))
  })

  it('on load failure shows the error text (not "empty") plus an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getCustomers).mockRejectedValue(new Error('backend down'))
    await mountCustomers()

    expect(wrapper.find('tbody').text()).toContain(t('CUSTOMERS_LOAD_ERROR'))
    expect(wrapper.text()).not.toContain(t('CUSTOMERS_EMPTY'))
    expect(useSnackbarStore(wrapper.pinia).message).toBe(`${t('CUSTOMERS_LOAD_ERROR')} backend down`)
  })

  it('navigates to the detail page when a name is clicked', async () => {
    await mountCustomers()

    await wrapper.findAll('tbody tr')[1].find('span.text-primary').trigger('click')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('CustomerDetailPage'))
    expect(wrapper.router.currentRoute.value.params.id).toBe('c2')
  })

  it('debounces search then refetches from page 1', async () => {
    await mountCustomers()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.mocked(getCustomers).mockClear()

    await wrapper.find('input').setValue('ali')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(getCustomers).toHaveBeenCalledWith({ page: 1, limit: 10, search: 'ali' }, expect.anything())
  })

  it('shows pagination only for multiple pages', async () => {
    await mountCustomers()
    expect(wrapper.find('.v-pagination').exists()).toBe(false)
    wrapper.unmount()

    vi.mocked(getCustomers).mockResolvedValue(paginated(customers, 4))
    await mountCustomers()
    expect(wrapper.find('.v-pagination').exists()).toBe(true)
  })
})

describe('CustomersPage: create / edit / delete', () => {
  const form = () => wrapper.findComponent(CustomerFormDialog)
  const createPayload = { name: 'New', email: 'n@example.com', password: 'longenough', role: 'customer' as const }

  async function clickAdd () {
    await wrapper.findAll('button').find(b => b.text() === t('CUSTOMERS_ADD'))!.trigger('click')
    await flushPromises()
  }

  it('saving a new customer sends the full payload, refetches, toasts and closes', async () => {
    vi.mocked(createCustomer).mockResolvedValue(makeCustomer())
    await mountCustomers()
    await clickAdd()
    expect(form().props('customer')).toBeNull()
    vi.mocked(getCustomers).mockClear()

    form().vm.$emit('save', createPayload)
    await flushPromises()

    expect(createCustomer).toHaveBeenCalledWith(createPayload)
    expect(getCustomers).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('CUSTOMERS_CREATE_SUCCESS'))
    expect(form().props('modelValue')).toBe(false)
  })

  it('editing sends ONLY name and phone (never credentials/role)', async () => {
    vi.mocked(updateCustomer).mockResolvedValue(makeCustomer())
    await mountCustomers()

    await wrapper.findAll('.mdi-pencil')[0].element.closest('button')!.click()
    await flushPromises()
    expect(form().props('customer')).toMatchObject({ id: 'c1' })

    // แม้ dialog จะส่ง field เกินมา หน้าต้องคัดเหลือแค่ name/phoneNumber
    form().vm.$emit('save', { name: 'Alice 2', phoneNumber: '0899999999', email: 'x@y.z', password: 'secret', role: 'admin' })
    await flushPromises()

    expect(updateCustomer).toHaveBeenCalledWith('c1', { name: 'Alice 2', phoneNumber: '0899999999' })
    expect(createCustomer).not.toHaveBeenCalled()
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('CUSTOMERS_UPDATE_SUCCESS'))
  })

  it('a failed save keeps the dialog open with an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(createCustomer).mockRejectedValue(new Error('email taken'))
    await mountCustomers()
    await clickAdd()

    form().vm.$emit('save', createPayload)
    await flushPromises()

    expect(form().props('modelValue')).toBe(true)
    expect(useSnackbarStore(wrapper.pinia).message).toContain('email taken')
  })

  it('Delete confirms first, then deletes and refetches', async () => {
    vi.mocked(deleteCustomer).mockResolvedValue(makeCustomer())
    await mountCustomers()
    vi.mocked(getCustomers).mockClear()

    await wrapper.findAll('.mdi-delete')[1].element.closest('button')!.click()
    await flushPromises()
    const confirmation = useConfirmationStore(wrapper.pinia)
    expect(confirmation.description).toBe(t('CUSTOMERS_DELETE_CONFIRM_DESC', { name: 'Bob' }))
    expect(deleteCustomer).not.toHaveBeenCalled()

    confirmation.confirm()
    await flushPromises()

    expect(deleteCustomer).toHaveBeenCalledWith('c2')
    expect(getCustomers).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('CUSTOMERS_DELETE_SUCCESS'))
  })

  it('cancelling the confirmation deletes nothing; a failed delete toasts an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteCustomer).mockRejectedValue(new Error('has orders'))
    await mountCustomers()

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).close()
    await flushPromises()
    expect(deleteCustomer).not.toHaveBeenCalled()

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).confirm()
    await flushPromises()
    expect(useSnackbarStore(wrapper.pinia).message).toContain('has orders')
  })
})
