// เทสต์หน้าสร้างออเดอร์: เลือกหนังสือ -> ตะกร้า (cart store จริง) -> checkout
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeBook, makeOrder, paginated, customer } from '@/test/fixtures'
import OrderCreatePage from '../OrderCreatePage.vue'
import { getBooks, getBook } from '@/api/modules/books/books.api'
import { createOrder } from '@/api/modules/orders/orders.api'
import { useCartStore } from '@/stores/cart'
import { useSnackbarStore } from '@/stores/snackbar'

vi.mock('@/api/modules/books/books.api', () => ({ getBooks: vi.fn(), getBook: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ createOrder: vi.fn() }))

const books = [
  makeBook({ id: 'b1', title: 'Clean Code', price: 450, stock: 3 }),
  makeBook({ id: 'b2', title: 'Refactoring', price: 300, stock: 0 })
]

let wrapper: VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }

async function mountCreate () {
  wrapper = await mountPage(OrderCreatePage, { user: customer }) as typeof wrapper
  return wrapper
}
const cart = () => useCartStore(wrapper.pinia)
const addButton = (title: string) => wrapper.findAll('.v-card')
  .find(card => card.text().includes(title))!
  .find('.mdi-cart-plus').element.closest('button')!

beforeEach(() => {
  vi.mocked(getBooks).mockResolvedValue(paginated(books))
  // ตะกร้าตรงกับข้อมูลจริงเสมอ เว้นแต่เทสต์นั้นจะ override — validate ตอน mount/checkout เลยไม่เปลี่ยนอะไร
  vi.mocked(getBook).mockImplementation(async id => books.find(b => b.id === id)!)
})
afterEach(() => {
  vi.useRealTimers()
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('OrderCreatePage: book picker', () => {
  it('lists books and starts with an empty-cart message', async () => {
    await mountCreate()

    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('Refactoring')
    expect(wrapper.text()).toContain(t('ORDERS_CART_EMPTY'))
  })

  it('shows skeletons while loading', async () => {
    vi.mocked(getBooks).mockReturnValue(new Promise(() => {}))
    await mountCreate()

    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(8)
  })

  it('on load failure shows an error alert instead of the grid, plus an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getBooks).mockRejectedValue(new Error('backend down'))
    await mountCreate()

    expect(wrapper.text()).toContain(t('BOOKS_LOAD_ERROR'))
    expect(wrapper.find('.mdi-cart-plus').exists()).toBe(false)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(`${t('BOOKS_LOAD_ERROR')} backend down`)
  })

  it('disables the add button for out-of-stock books', async () => {
    await mountCreate()

    expect(addButton('Clean Code').disabled).toBe(false)
    expect(addButton('Refactoring').disabled).toBe(true)
  })

  it('debounces search then refetches from page 1', async () => {
    await mountCreate()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.mocked(getBooks).mockClear()

    await wrapper.find('input').setValue('clean')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(getBooks).toHaveBeenCalledWith({ page: 1, limit: 12, search: 'clean' }, expect.anything())
  })
})

describe('OrderCreatePage: cart', () => {
  it('adding a book shows it with price × quantity and the total', async () => {
    await mountCreate()

    addButton('Clean Code').click()
    await flushPromises()

    expect(wrapper.text()).not.toContain(t('ORDERS_CART_EMPTY'))
    expect(wrapper.text()).toContain('฿450 x 1')
    expect(wrapper.text()).toContain('฿450')
  })

  it('adding the same book again increments quantity and total', async () => {
    await mountCreate()

    addButton('Clean Code').click()
    addButton('Clean Code').click()
    await flushPromises()

    expect(cart().items).toHaveLength(1)
    expect(cart().items[0].quantity).toBe(2)
    expect(wrapper.text()).toContain('฿450 x 2')
    expect(wrapper.text()).toContain('฿900')
  })

  it('+ and − adjust the quantity, + stops at stock and − stops at 1', async () => {
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()

    const plus = () => wrapper.find('.mdi-plus').element.closest('button')!
    const minus = () => wrapper.find('.mdi-minus').element.closest('button')!

    plus().click(); plus().click()
    await flushPromises()
    expect(cart().items[0].quantity).toBe(3)
    expect(plus().disabled).toBe(true)

    minus().click(); minus().click(); minus().click()
    await flushPromises()
    expect(cart().items[0].quantity).toBe(1)
  })

  it('the trash button removes an item and brings back the empty message', async () => {
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()

    wrapper.find('.v-card .mdi-delete').element.closest('button')!.click()
    await flushPromises()

    expect(cart().items).toEqual([])
    expect(wrapper.text()).toContain(t('ORDERS_CART_EMPTY'))
  })

  it('hides the checkout button for an empty cart', async () => {
    await mountCreate()

    expect(wrapper.text()).not.toContain(t('ORDERS_CHECKOUT'))
  })
})

describe('OrderCreatePage: checkout', () => {
  const checkoutButton = () => wrapper.findAll('button').find(b => b.text() === t('ORDERS_CHECKOUT'))!

  async function fillCartAndCheckout () {
    addButton('Clean Code').click()
    await flushPromises()
    await checkoutButton().trigger('click')
    await flushPromises()
  }

  it('sends only bookId+quantity, toasts success, clears the cart and opens the new order', async () => {
    vi.mocked(createOrder).mockResolvedValue(makeOrder({ id: 'new-order' }))
    await mountCreate()

    await fillCartAndCheckout()

    expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'b1', quantity: 1 }] })
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('ORDERS_CHECKOUT_SUCCESS'))
    expect(cart().items).toEqual([])
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('OrderDetailPage'))
    expect(wrapper.router.currentRoute.value.params.id).toBe('new-order')
  })

  it('on failure keeps the cart, stays on the page and shows an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(createOrder).mockRejectedValue(new Error('insufficient stock'))
    await mountCreate()

    await fillCartAndCheckout()

    expect(cart().items).toHaveLength(1)
    expect(useSnackbarStore(wrapper.pinia).type).toBe('error')
    expect(useSnackbarStore(wrapper.pinia).message).toContain('insufficient stock')
    expect(wrapper.router.currentRoute.value.name).not.toBe('OrderDetailPage')
  })
})

describe('OrderCreatePage: cart validation', () => {
  const checkoutButton = () => wrapper.findAll('button').find(b => b.text() === t('ORDERS_CHECKOUT'))!

  it('stops checkout and warns when the cart no longer matches the backend', async () => {
    vi.mocked(createOrder).mockResolvedValue(makeOrder({ id: 'new-order' }))
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()
    vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'b1', title: 'Clean Code', price: 500, stock: 3 }))

    await checkoutButton().trigger('click')
    await flushPromises()

    expect(createOrder).not.toHaveBeenCalled()
    expect(cart().items[0].price).toBe(500)
    expect(useSnackbarStore(wrapper.pinia).type).toBe('warning')
    expect(useSnackbarStore(wrapper.pinia).message).toContain('Clean Code')
    expect(wrapper.text()).toContain('฿500 x 1')
  })

  it('validates a persisted cart on mount and warns about changes', async () => {
    vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'b1', title: 'Clean Code', price: 999, stock: 3 }))
    wrapper = await mountPage(OrderCreatePage, {
      user: customer,
      setup: pinia => useCartStore(pinia).add({ id: 'b1', title: 'Clean Code', price: 450, stock: 3 })
    }) as typeof wrapper
    await flushPromises()

    expect(cart().items[0].price).toBe(999)
    expect(useSnackbarStore(wrapper.pinia).type).toBe('warning')
  })
})

// checkout ที่เริ่มแล้วค้างข้าม await (validate / POST) ต้องไม่ไปกระทบตะกร้าหรือ session ที่เปลี่ยนไประหว่างรอ —
// ใช้ deferred promise ควบคุมลำดับเอง ตะกร้าเป็น store จริง mock เฉพาะ api/modules/*
describe('OrderCreatePage: checkout that outlives its cart or session', () => {
  const checkoutButton = () => wrapper.findAll('button').find(b => b.text() === t('ORDERS_CHECKOUT'))!
  const other = { id: 'b3', title: 'Other Book', price: 100, stock: 5 }

  function deferred<T> () {
    let resolve!: (value: T) => void
    const promise = new Promise<T>((res) => { resolve = res })
    return { promise, resolve }
  }

  // ใส่ Clean Code (b1) ลงตะกร้า แล้วกด checkout โดยให้ validate (getBook) ค้างจนกว่าจะ resolve เอง
  async function startCheckoutWithPendingValidation () {
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()
    const validation = deferred<ReturnType<typeof makeBook>>()
    vi.mocked(getBook).mockReturnValue(validation.promise)
    await checkoutButton().trigger('click')
    return validation
  }

  it('does not order the new session\'s cart when validation of the old session resolves late', async () => {
    const validation = await startCheckoutWithPendingValidation()

    cart().claim('another-user') // logout -> login เป็นคนอื่น: ตะกร้าเก่าถูกล้าง
    cart().add(other)
    validation.resolve(books[0]) // ผลตรวจของ b1 (ไม่มีรายการนี้แล้ว จึงไม่มี change) กลับมาทีหลัง
    await flushPromises()

    expect(createOrder).not.toHaveBeenCalled()
    expect(cart().items.map(item => item.bookId)).toEqual(['b3'])
    expect(wrapper.router.currentRoute.value.name).not.toBe('OrderDetailPage')
  })

  it('does not order after the page was left while validating', async () => {
    const validation = await startCheckoutWithPendingValidation()

    wrapper.unmount()
    validation.resolve(books[0])
    await flushPromises()

    expect(createOrder).not.toHaveBeenCalled()
    expect(wrapper.router.currentRoute.value.name).not.toBe('OrderDetailPage')
    expect(useSnackbarStore(wrapper.pinia).message).toBe('')
  })

  it('does not order items that were added or changed after validation started, and tells the user', async () => {
    const validation = await startCheckoutWithPendingValidation()

    cart().add(other) // รายการใหม่ที่ยังไม่เคยถูกตรวจ
    validation.resolve(books[0])
    await flushPromises()

    expect(createOrder).not.toHaveBeenCalled()
    expect(cart().items.map(item => item.bookId)).toEqual(['b1', 'b3'])
    expect(useSnackbarStore(wrapper.pinia).type).toBe('warning')
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('ORDERS_CART_EDITED'))
  })

  it('does not order when the quantity was changed during validation', async () => {
    const validation = await startCheckoutWithPendingValidation()

    cart().setQuantity('b1', 3)
    validation.resolve(books[0])
    await flushPromises()

    expect(createOrder).not.toHaveBeenCalled()
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('ORDERS_CART_EDITED'))
  })

  it('does not clear or announce over the new session\'s cart when the old order resolves late', async () => {
    const posting = deferred<ReturnType<typeof makeOrder>>()
    vi.mocked(createOrder).mockReturnValue(posting.promise)
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()
    await checkoutButton().trigger('click')
    await vi.waitFor(() => expect(createOrder).toHaveBeenCalled())

    cart().claim('another-user')
    cart().add(other)
    posting.resolve(makeOrder({ id: 'old-order' }))
    await flushPromises()

    expect(cart().items.map(item => item.bookId)).toEqual(['b3'])
    expect(useSnackbarStore(wrapper.pinia).message).not.toBe(t('ORDERS_CHECKOUT_SUCCESS'))
    expect(wrapper.router.currentRoute.value.name).not.toBe('OrderDetailPage')
  })

  // S1: UI ไม่ล็อกปุ่มระหว่างรอ POST — จำนวนที่ผู้ใช้กดเพิ่มหลังส่งต้องไม่หายไปพร้อมรายการที่สั่งแล้ว
  async function startCheckoutWithPendingOrder (initialClicks: number) {
    const posting = deferred<ReturnType<typeof makeOrder>>()
    vi.mocked(createOrder).mockReturnValue(posting.promise)
    await mountCreate()
    for (let i = 0; i < initialClicks; i++) addButton('Clean Code').click()
    await flushPromises()
    await checkoutButton().trigger('click')
    await vi.waitFor(() => expect(createOrder).toHaveBeenCalled())
    return posting
  }

  it('keeps the quantity added through the add button while the order is in flight', async () => {
    const posting = await startCheckoutWithPendingOrder(1)

    addButton('Clean Code').click()
    await flushPromises()
    expect(cart().items[0].quantity).toBe(2)
    posting.resolve(makeOrder({ id: 'new-order' }))
    await flushPromises()

    expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'b1', quantity: 1 }] })
    expect(cart().items.map(item => ({ bookId: item.bookId, quantity: item.quantity }))).toEqual([{ bookId: 'b1', quantity: 1 }])
  })

  it('keeps the quantity added through the + button while the order is in flight', async () => {
    const posting = await startCheckoutWithPendingOrder(2)

    wrapper.find('.mdi-plus').element.closest('button')!.click()
    await flushPromises()
    expect(cart().items[0].quantity).toBe(3)
    posting.resolve(makeOrder({ id: 'new-order' }))
    await flushPromises()

    expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'b1', quantity: 2 }] })
    expect(cart().items.map(item => item.quantity)).toEqual([1])
  })

  it('a normal checkout still validates once and orders exactly the validated items', async () => {
    vi.mocked(createOrder).mockResolvedValue(makeOrder({ id: 'new-order' }))
    await mountCreate()
    addButton('Clean Code').click()
    await flushPromises()
    await checkoutButton().trigger('click')
    await flushPromises()

    expect(createOrder).toHaveBeenCalledTimes(1)
    expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'b1', quantity: 1 }] })
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('OrderDetailPage'))
  })
})
