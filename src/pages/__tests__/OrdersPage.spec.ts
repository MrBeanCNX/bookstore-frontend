// เทสต์หน้า Orders (รายการ + กรองตามสถานะ) — ไม่มี create/update/delete ในหน้านี้ (สร้างผ่าน OrderCreatePage)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeOrder, paginated, customer } from '@/test/fixtures'
import OrdersPage from '../OrdersPage.vue'
import { getOrders } from '@/api/modules/orders/orders.api'
import { useSnackbarStore } from '@/stores/snackbar'

vi.mock('@/api/modules/orders/orders.api', () => ({ getOrders: vi.fn(), createOrder: vi.fn() }))

const orders = [
  makeOrder({ id: 'order-aaa', status: 'pending' }),
  makeOrder({ id: 'order-bbb', status: 'delivered' })
]

let wrapper: VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }

async function mountOrders (path?: string) {
  wrapper = await mountPage(OrdersPage, { user: customer, path }) as typeof wrapper
  return wrapper
}

beforeEach(() => {
  vi.mocked(getOrders).mockResolvedValue(paginated(orders))
})
afterEach(() => {
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('OrdersPage', () => {
  it('fetches 10 per page with no status filter and renders a row per order', async () => {
    await mountOrders()

    expect(getOrders).toHaveBeenCalledWith({ page: 1, limit: 10, status: undefined }, { signal: expect.any(AbortSignal) })
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('order-aaa')
    expect(rows[0].text()).toContain(t('ORDERS_STATUS_PENDING'))
    expect(rows[1].text()).toContain(t('ORDERS_STATUS_DELIVERED'))
    expect(rows[0].text()).toContain('01 Jan 2026')
  })

  it('colors the status chip by status', async () => {
    await mountOrders()

    const chips = wrapper.findAll('.v-chip')
    expect(chips[0].classes().join(' ')).toContain('text-grey')
    expect(chips[1].classes().join(' ')).toContain('text-success')
  })

  it('shows the empty text when there are no orders', async () => {
    vi.mocked(getOrders).mockResolvedValue(paginated([]))
    await mountOrders()

    expect(wrapper.text()).toContain(t('ORDERS_EMPTY'))
  })

  it('on load failure shows the error text (not "empty") plus an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getOrders).mockRejectedValue(new Error('backend down'))
    await mountOrders()

    expect(wrapper.find('tbody').text()).toContain(t('ORDERS_LOAD_ERROR'))
    expect(wrapper.text()).not.toContain(t('ORDERS_EMPTY'))
    expect(useSnackbarStore(wrapper.pinia).message).toBe(`${t('ORDERS_LOAD_ERROR')} backend down`)
  })

  it('View opens that order', async () => {
    await mountOrders()

    await wrapper.findAll('tbody tr')[1].find('button').trigger('click')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('OrderDetailPage'))
    expect(wrapper.router.currentRoute.value.params.id).toBe('order-bbb')
  })

  it('"New order" links to the create page', async () => {
    await mountOrders()

    const link = wrapper.findAll('a').find(a => a.text().includes(t('ORDERS_NEW')))!
    expect(link.attributes('href')).toBe('/orders/new')
  })

  it('filtering by status refetches with that status from page 1', async () => {
    await mountOrders()
    vi.mocked(getOrders).mockClear()

    const select = wrapper.findComponent({ name: 'VSelect' })
    select.vm.$emit('update:modelValue', 'shipped')
    await flushPromises()

    expect(getOrders).toHaveBeenCalledWith({ page: 1, limit: 10, status: 'shipped' }, expect.anything())
  })

  it('shows pagination only for multiple pages and refetches the chosen page', async () => {
    await mountOrders()
    expect(wrapper.find('.v-pagination').exists()).toBe(false)
    wrapper.unmount()

    vi.mocked(getOrders).mockResolvedValue(paginated(orders, 3))
    await mountOrders()
    vi.mocked(getOrders).mockClear()
    await wrapper.findAll('.v-pagination__item').find(item => item.text() === '2')!.find('button').trigger('click')
    await flushPromises()

    expect(getOrders).toHaveBeenCalledWith({ page: 2, limit: 10, status: undefined }, expect.anything())
  })
})

describe('OrdersPage: state in the URL', () => {
  it('starts from ?page and ?status in the URL', async () => {
    await mountOrders('/orders?page=2&status=shipped')

    expect(getOrders).toHaveBeenCalledWith({ page: 2, limit: 10, status: 'shipped' }, expect.anything())
  })

  it('ignores an unknown ?status instead of sending it to the backend', async () => {
    await mountOrders('/orders?status=bogus')

    expect(getOrders).toHaveBeenCalledWith({ page: 1, limit: 10, status: undefined }, expect.anything())
  })

  it('follows the URL when the status changes', async () => {
    await mountOrders('/orders')
    vi.mocked(getOrders).mockClear()

    await wrapper.router.push('/orders?status=delivered')
    await flushPromises()

    expect(getOrders).toHaveBeenCalledWith({ page: 1, limit: 10, status: 'delivered' }, expect.anything())
  })
})
