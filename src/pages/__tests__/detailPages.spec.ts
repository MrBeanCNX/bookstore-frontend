// เทสต์หน้า detail ทั้ง 4 (Book / Author / Customer / Order) — จุดที่เน้น:
//  - อ่าน id จาก URL ผ่าน useRouteId และ "refetch เมื่อ id เปลี่ยนโดยไม่ remount" (/books/1 -> /books/2)
//  - loading / error / สิทธิ์ / แก้ไข / ลบ / ย้อนกลับ
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeBook, makeAuthor, makeCustomer, makeOrder, admin, customer } from '@/test/fixtures'
import BookDetailPage from '../BookDetailPage.vue'
import AuthorDetailPage from '../AuthorDetailPage.vue'
import CustomerDetailPage from '../CustomerDetailPage.vue'
import OrderDetailPage from '../OrderDetailPage.vue'
import BookFormDialog from '@/components/dialogs/forms/BookFormDialog.vue'
import AuthorFormDialog from '@/components/dialogs/forms/AuthorFormDialog.vue'
import CustomerFormDialog from '@/components/dialogs/forms/CustomerFormDialog.vue'
import { getBook, updateBook, deleteBook } from '@/api/modules/books/books.api'
import { getAuthor, getAuthors, updateAuthor, deleteAuthor } from '@/api/modules/authors/authors.api'
import { getCustomer, updateCustomer, deleteCustomer } from '@/api/modules/customers/customers.api'
import { getOrder, updateOrderStatus, cancelOrder } from '@/api/modules/orders/orders.api'
import { useSnackbarStore } from '@/stores/snackbar'
import { useConfirmationStore } from '@/stores/confirmation'

vi.mock('@/api/modules/books/books.api', () => ({ getBook: vi.fn(), getBooks: vi.fn(), updateBook: vi.fn(), deleteBook: vi.fn() }))
vi.mock('@/api/modules/authors/authors.api', () => ({ getAuthor: vi.fn(), getAuthors: vi.fn(), updateAuthor: vi.fn(), deleteAuthor: vi.fn() }))
vi.mock('@/api/modules/customers/customers.api', () => ({ getCustomer: vi.fn(), updateCustomer: vi.fn(), deleteCustomer: vi.fn() }))
vi.mock('@/api/modules/orders/orders.api', () => ({ getOrder: vi.fn(), updateOrderStatus: vi.fn(), cancelOrder: vi.fn(), createOrder: vi.fn() }))

type Wrapper = VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }
let wrapper: Wrapper

const toast = () => useSnackbarStore(wrapper.pinia)
const confirmation = () => useConfirmationStore(wrapper.pinia)
const iconButton = (icon: string) => wrapper.find(`.${icon}`).element.closest('button')!
async function mount (component: Parameters<typeof mountPage>[0], path: string, user = admin) {
  wrapper = await mountPage(component, { user, path }) as Wrapper
  return wrapper
}

beforeEach(() => {
  vi.mocked(getAuthors).mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 } } as never)
})
afterEach(() => {
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('BookDetailPage', () => {
  const book = makeBook({ id: 'b1', title: 'Clean Code', price: 1250, stock: 4, authorId: 'a1' })

  beforeEach(() => {
    vi.mocked(getBook).mockResolvedValue(book)
    vi.mocked(getAuthor).mockResolvedValue(makeAuthor({ id: 'a1', name: 'Robert Martin' }))
  })

  it('reads the id from the URL and shows the book with its author', async () => {
    await mount(BookDetailPage, '/books/b1')

    expect(getBook).toHaveBeenCalledWith('b1', { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('฿1,250')
    expect(wrapper.text()).toContain(t('BOOKS_STOCK', { number: 4 }))
    expect(wrapper.text()).toContain('Robert Martin')
    expect(getAuthor).toHaveBeenCalledWith('a1')
  })

  it('shows a skeleton while loading', async () => {
    vi.mocked(getBook).mockReturnValue(new Promise(() => {}))
    await mount(BookDetailPage, '/books/b1')

    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
  })

  it('shows an error alert when the book cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getBook).mockRejectedValue(new Error('not found'))
    await mount(BookDetailPage, '/books/missing')

    expect(wrapper.text()).toContain(t('BOOKS_LOAD_ERROR'))
  })

  it('falls back to "-" for the author when the author request fails', async () => {
    vi.mocked(getAuthor).mockRejectedValue(new Error('gone'))
    await mount(BookDetailPage, '/books/b1')

    expect(wrapper.text()).toContain(`${t('BOOKS_FIELD_AUTHOR')} : -`)
  })

  it('refetches when the id changes without remounting (/books/b1 -> /books/b2)', async () => {
    await mount(BookDetailPage, '/books/b1')
    vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'b2', title: 'Refactoring', authorId: 'a1' }))

    await wrapper.router.push('/books/b2')
    await flushPromises()

    expect(getBook).toHaveBeenLastCalledWith('b2', expect.anything())
    expect(wrapper.text()).toContain('Refactoring')
    expect(wrapper.text()).not.toContain('Clean Code')
  })

  it('does not refetch the author when the same book is refetched with the same authorId', async () => {
    await mount(BookDetailPage, '/books/b1')
    expect(getAuthor).toHaveBeenCalledTimes(1)

    vi.mocked(updateBook).mockResolvedValue(book)
    wrapper.findComponent(BookFormDialog).vm.$emit('save', { title: 'X', price: 1, stock: 1, authorId: 'a1' })
    await flushPromises()

    expect(getBook).toHaveBeenCalledTimes(2)
    expect(getAuthor).toHaveBeenCalledTimes(1)
  })

  it('hides edit/delete for customers and shows them for admins', async () => {
    await mount(BookDetailPage, '/books/b1', customer)
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
    wrapper.unmount()

    await mount(BookDetailPage, '/books/b1', admin)
    expect(wrapper.find('.mdi-pencil').exists()).toBe(true)
    expect(wrapper.find('.mdi-delete').exists()).toBe(true)
  })

  it('edit: opens the dialog, saves by id, refetches, toasts and closes', async () => {
    vi.mocked(updateBook).mockResolvedValue(book)
    await mount(BookDetailPage, '/books/b1')

    iconButton('mdi-pencil').click()
    await flushPromises()
    const dialog = wrapper.findComponent(BookFormDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('book')).toMatchObject({ id: 'b1' })

    const payload = { title: 'Clean Code 2', price: 99, stock: 2, authorId: 'a1' }
    dialog.vm.$emit('save', payload)
    await flushPromises()

    expect(updateBook).toHaveBeenCalledWith('b1', payload)
    expect(getBook).toHaveBeenCalledTimes(2)
    expect(toast().message).toBe(t('BOOKS_UPDATE_SUCCESS'))
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('edit failure keeps the dialog open with an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(updateBook).mockRejectedValue(new Error('invalid'))
    await mount(BookDetailPage, '/books/b1')

    iconButton('mdi-pencil').click()
    await flushPromises()
    wrapper.findComponent(BookFormDialog).vm.$emit('save', { title: 'X', price: 1, stock: 1, authorId: 'a1' })
    await flushPromises()

    expect(wrapper.findComponent(BookFormDialog).props('modelValue')).toBe(true)
    expect(toast().message).toContain('invalid')
  })

  it('delete: confirms, deletes, toasts and returns to the books list', async () => {
    vi.mocked(deleteBook).mockResolvedValue(book)
    await mount(BookDetailPage, '/books/b1')

    iconButton('mdi-delete').click()
    await flushPromises()
    expect(confirmation().description).toBe(t('BOOKS_DELETE_CONFIRM_DESC', { title: 'Clean Code' }))
    expect(deleteBook).not.toHaveBeenCalled()

    confirmation().confirm()
    await flushPromises()

    expect(deleteBook).toHaveBeenCalledWith('b1')
    expect(toast().message).toBe(t('BOOKS_DELETE_SUCCESS'))
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('BooksPage'))
  })

  it('delete cancelled does nothing; delete failure toasts an error and stays', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteBook).mockRejectedValue(new Error('has orders'))
    await mount(BookDetailPage, '/books/b1')

    iconButton('mdi-delete').click()
    await flushPromises()
    confirmation().close()
    await flushPromises()
    expect(deleteBook).not.toHaveBeenCalled()

    iconButton('mdi-delete').click()
    await flushPromises()
    confirmation().confirm()
    await flushPromises()
    expect(toast().message).toContain('has orders')
    expect(wrapper.router.currentRoute.value.name).toBe('BookDetailPage')
  })

  it('the back button goes back in history', async () => {
    await mount(BookDetailPage, '/books/b1')
    const back = vi.spyOn(wrapper.router, 'back').mockImplementation(() => {})

    await wrapper.findAll('button').find(b => b.text() === t('BOOKS_BACK'))!.trigger('click')

    expect(back).toHaveBeenCalled()
  })
})

describe('AuthorDetailPage', () => {
  const author = makeAuthor({ id: 'a1', name: 'Robert Martin', email: 'bob@example.com' })

  beforeEach(() => {
    vi.mocked(getAuthor).mockResolvedValue(author)
  })

  it('shows the author loaded by the URL id', async () => {
    await mount(AuthorDetailPage, '/authors/a1')

    expect(getAuthor).toHaveBeenCalledWith('a1', { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('Robert Martin')
    expect(wrapper.text()).toContain('bob@example.com')
  })

  it('shows a skeleton, and an error alert on failure', async () => {
    vi.mocked(getAuthor).mockReturnValue(new Promise(() => {}))
    await mount(AuthorDetailPage, '/authors/a1')
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    wrapper.unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getAuthor).mockRejectedValue(new Error('nope'))
    await mount(AuthorDetailPage, '/authors/a1')
    expect(wrapper.text()).toContain(t('AUTHORS_LOAD_ERROR'))
  })

  it('refetches when the id changes without remounting', async () => {
    await mount(AuthorDetailPage, '/authors/a1')
    vi.mocked(getAuthor).mockResolvedValue(makeAuthor({ id: 'a2', name: 'Martin Fowler' }))

    await wrapper.router.push('/authors/a2')
    await flushPromises()

    expect(getAuthor).toHaveBeenLastCalledWith('a2', expect.anything())
    expect(wrapper.text()).toContain('Martin Fowler')
  })

  it('hides edit/delete for customers', async () => {
    await mount(AuthorDetailPage, '/authors/a1', customer)

    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
  })

  it('edit saves by id, refetches, toasts and closes', async () => {
    vi.mocked(updateAuthor).mockResolvedValue(author)
    await mount(AuthorDetailPage, '/authors/a1')

    iconButton('mdi-pencil').click()
    await flushPromises()
    const dialog = wrapper.findComponent(AuthorFormDialog)
    dialog.vm.$emit('save', { name: 'Uncle Bob', email: 'bob@example.com' })
    await flushPromises()

    expect(updateAuthor).toHaveBeenCalledWith('a1', { name: 'Uncle Bob', email: 'bob@example.com' })
    expect(getAuthor).toHaveBeenCalledTimes(2)
    expect(toast().message).toBe(t('AUTHORS_UPDATE_SUCCESS'))
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('delete confirms, deletes and returns to the list', async () => {
    vi.mocked(deleteAuthor).mockResolvedValue(author)
    await mount(AuthorDetailPage, '/authors/a1')

    iconButton('mdi-delete').click()
    await flushPromises()
    expect(confirmation().description).toBe(t('AUTHORS_DELETE_CONFIRM_DESC', { name: 'Robert Martin' }))
    confirmation().confirm()
    await flushPromises()

    expect(deleteAuthor).toHaveBeenCalledWith('a1')
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('AuthorsPage'))
  })

  it('a failed delete toasts an error and stays', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteAuthor).mockRejectedValue(new Error('has books'))
    await mount(AuthorDetailPage, '/authors/a1')

    iconButton('mdi-delete').click()
    await flushPromises()
    confirmation().confirm()
    await flushPromises()

    expect(toast().message).toContain('has books')
    expect(wrapper.router.currentRoute.value.name).toBe('AuthorDetailPage')
  })
})

describe('CustomerDetailPage', () => {
  const target = makeCustomer({ id: 'c1', name: 'Alice', email: 'alice@example.com', phoneNumber: '0812345678', role: 'customer' })

  beforeEach(() => {
    vi.mocked(getCustomer).mockResolvedValue(target)
  })

  it('shows name, email, role and phone', async () => {
    await mount(CustomerDetailPage, '/customers/c1')

    expect(getCustomer).toHaveBeenCalledWith('c1', { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('alice@example.com')
    expect(wrapper.text()).toContain(`${t('CUSTOMERS_FIELD_ROLE')}: ${t('CUSTOMERS_ROLE_CUSTOMER')}`)
    expect(wrapper.text()).toContain(`${t('CUSTOMERS_FIELD_PHONE')}: 0812345678`)
  })

  it('shows "-" when there is no phone number, and the admin role label for admins', async () => {
    vi.mocked(getCustomer).mockResolvedValue(makeCustomer({ phoneNumber: null as never, role: 'admin' }))
    await mount(CustomerDetailPage, '/customers/c1')

    expect(wrapper.text()).toContain(`${t('CUSTOMERS_FIELD_PHONE')}: -`)
    expect(wrapper.text()).toContain(t('CUSTOMERS_ROLE_ADMIN'))
  })

  it('shows an error alert on failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getCustomer).mockRejectedValue(new Error('nope'))
    await mount(CustomerDetailPage, '/customers/c1')

    expect(wrapper.text()).toContain(t('CUSTOMERS_LOAD_ERROR'))
  })

  it('refetches when the id changes without remounting', async () => {
    await mount(CustomerDetailPage, '/customers/c1')
    vi.mocked(getCustomer).mockResolvedValue(makeCustomer({ id: 'c2', name: 'Bob' }))

    await wrapper.router.push('/customers/c2')
    await flushPromises()

    expect(getCustomer).toHaveBeenLastCalledWith('c2', expect.anything())
    expect(wrapper.text()).toContain('Bob')
  })

  it('edit sends only name and phone, then refetches and closes', async () => {
    vi.mocked(updateCustomer).mockResolvedValue(target)
    await mount(CustomerDetailPage, '/customers/c1')

    iconButton('mdi-pencil').click()
    await flushPromises()
    const dialog = wrapper.findComponent(CustomerFormDialog)
    dialog.vm.$emit('save', { name: 'Alice 2', phoneNumber: '0899999999', email: 'x@y.z', password: 'secret', role: 'admin' })
    await flushPromises()

    expect(updateCustomer).toHaveBeenCalledWith('c1', { name: 'Alice 2', phoneNumber: '0899999999' })
    expect(getCustomer).toHaveBeenCalledTimes(2)
    expect(toast().message).toBe(t('CUSTOMERS_UPDATE_SUCCESS'))
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('delete confirms, deletes and returns to the list', async () => {
    vi.mocked(deleteCustomer).mockResolvedValue(target)
    await mount(CustomerDetailPage, '/customers/c1')

    iconButton('mdi-delete').click()
    await flushPromises()
    confirmation().confirm()
    await flushPromises()

    expect(deleteCustomer).toHaveBeenCalledWith('c1')
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('CustomersPage'))
  })
})

describe('OrderDetailPage', () => {
  const order = makeOrder({ id: 'o1', customerId: 'customer-1', status: 'pending' })
  const titles: Record<string, string> = { 'book-1': 'Clean Code', 'book-2': 'Refactoring' }

  beforeEach(() => {
    vi.mocked(getOrder).mockResolvedValue(order)
    vi.mocked(getBook).mockImplementation(async (id: string) => makeBook({ id, title: titles[id] }))
  })

  it('shows id, status, items with resolved book titles, subtotals and total', async () => {
    await mount(OrderDetailPage, '/orders/o1', customer)

    expect(getOrder).toHaveBeenCalledWith('o1', { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('o1')
    expect(wrapper.text()).toContain(t('ORDERS_STATUS_PENDING'))
    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('Refactoring')
    expect(wrapper.text()).toContain('฿900') // 450 × 2
    expect(wrapper.text()).toContain('฿1,200') // 900 + 300
  })

  it('falls back to the book id when a book title cannot be loaded', async () => {
    vi.mocked(getBook).mockImplementation(async (id: string) => {
      if (id === 'book-2') throw new Error('gone')
      return makeBook({ id, title: titles[id] })
    })
    await mount(OrderDetailPage, '/orders/o1', customer)

    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('book-2')
  })

  it('looks up each distinct book only once', async () => {
    vi.mocked(getOrder).mockResolvedValue(makeOrder({
      items: [
        { id: 'i1', orderId: 'o1', bookId: 'book-1', quantity: 1, priceAtPurchase: 10 },
        { id: 'i2', orderId: 'o1', bookId: 'book-1', quantity: 2, priceAtPurchase: 10 }
      ] as never
    }))
    await mount(OrderDetailPage, '/orders/o1', customer)

    expect(getBook).toHaveBeenCalledTimes(1)
  })

  it('shows a skeleton while loading and an error alert on failure or missing order', async () => {
    vi.mocked(getOrder).mockReturnValue(new Promise(() => {}))
    await mount(OrderDetailPage, '/orders/o1', customer)
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    wrapper.unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getOrder).mockRejectedValue(new Error('nope'))
    await mount(OrderDetailPage, '/orders/o1', customer)
    expect(wrapper.text()).toContain(t('ORDERS_LOAD_ERROR'))
  })

  it('refetches when the id changes without remounting', async () => {
    await mount(OrderDetailPage, '/orders/o1', customer)
    vi.mocked(getOrder).mockResolvedValue(makeOrder({ id: 'o2', status: 'shipped' }))

    await wrapper.router.push('/orders/o2')
    await flushPromises()

    expect(getOrder).toHaveBeenLastCalledWith('o2', expect.anything())
    expect(wrapper.text()).toContain(t('ORDERS_STATUS_SHIPPED'))
  })

  describe('as the customer who placed the order', () => {
    it('can cancel a pending order: confirms, cancels, refetches and toasts', async () => {
      vi.mocked(cancelOrder).mockResolvedValue(order)
      await mount(OrderDetailPage, '/orders/o1', customer)

      await wrapper.findAll('button').find(b => b.text() === t('ORDERS_CANCEL'))!.trigger('click')
      await flushPromises()
      expect(confirmation().alert).toBe(true)
      expect(cancelOrder).not.toHaveBeenCalled()

      confirmation().confirm()
      await flushPromises()

      expect(cancelOrder).toHaveBeenCalledWith('o1')
      expect(getOrder).toHaveBeenCalledTimes(2)
      expect(toast().message).toBe(t('ORDERS_CANCEL_SUCCESS'))
    })

    it('declining the confirmation cancels nothing', async () => {
      await mount(OrderDetailPage, '/orders/o1', customer)

      await wrapper.findAll('button').find(b => b.text() === t('ORDERS_CANCEL'))!.trigger('click')
      await flushPromises()
      confirmation().close()
      await flushPromises()

      expect(cancelOrder).not.toHaveBeenCalled()
    })

    it('a failed cancel shows an error snackbar', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.mocked(cancelOrder).mockRejectedValue(new Error('already shipped'))
      await mount(OrderDetailPage, '/orders/o1', customer)

      await wrapper.findAll('button').find(b => b.text() === t('ORDERS_CANCEL'))!.trigger('click')
      await flushPromises()
      confirmation().confirm()
      await flushPromises()

      expect(toast().message).toContain('already shipped')
    })

    it.each(['confirmed', 'shipped', 'delivered', 'cancelled'] as const)('cannot cancel a %s order', async (status) => {
      vi.mocked(getOrder).mockResolvedValue(makeOrder({ status }))
      await mount(OrderDetailPage, '/orders/o1', customer)

      expect(wrapper.text()).not.toContain(t('ORDERS_CANCEL'))
    })
  })

  it('a customer cannot cancel an order placed by someone else', async () => {
    vi.mocked(getOrder).mockResolvedValue(makeOrder({ customerId: 'someone-else' }))
    await mount(OrderDetailPage, '/orders/o1', customer)

    expect(wrapper.text()).not.toContain(t('ORDERS_CANCEL'))
  })

  describe('as an admin', () => {
    const statusSelect = () => wrapper.findComponent({ name: 'VSelect' })

    it('sees a status selector (and no cancel button) preset to the current status', async () => {
      await mount(OrderDetailPage, '/orders/o1', admin)

      expect(statusSelect().exists()).toBe(true)
      expect(statusSelect().props('modelValue')).toBe('pending')
      expect(wrapper.text()).not.toContain(t('ORDERS_CANCEL'))
    })

    it('changing the status updates it, refetches and toasts', async () => {
      vi.mocked(updateOrderStatus).mockResolvedValue(order)
      await mount(OrderDetailPage, '/orders/o1', admin)

      statusSelect().vm.$emit('update:modelValue', 'shipped')
      await flushPromises()

      expect(updateOrderStatus).toHaveBeenCalledWith('o1', 'shipped')
      expect(getOrder).toHaveBeenCalledTimes(2)
      expect(toast().message).toBe(t('ORDERS_STATUS_UPDATE_SUCCESS'))
    })

    it('re-selecting the current status does nothing', async () => {
      await mount(OrderDetailPage, '/orders/o1', admin)

      statusSelect().vm.$emit('update:modelValue', 'pending')
      await flushPromises()

      expect(updateOrderStatus).not.toHaveBeenCalled()
    })

    it('on failure reverts the selector and shows an error snackbar', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.mocked(updateOrderStatus).mockRejectedValue(new Error('invalid transition'))
      await mount(OrderDetailPage, '/orders/o1', admin)

      statusSelect().vm.$emit('update:modelValue', 'delivered')
      await flushPromises()

      expect(statusSelect().props('modelValue')).toBe('pending')
      expect(toast().message).toContain('invalid transition')
    })
  })
})

// การยืนยัน (confirmation dialog) เป็น global แต่หน้า detail ใช้ component ซ้ำเมื่อ route เปลี่ยน (/x/A -> /x/B):
// ผู้ใช้ยืนยันคำถามของ A แล้ว mutation ต้องไปที่ A เท่านั้น ห้ามกลายเป็น B — ใช้ router + confirmation store จริง
describe('detail pages: confirmation is bound to the entity that was asked about', () => {
  function deferred<T> () {
    let resolve!: (value: T) => void
    const promise = new Promise<T>((res) => { resolve = res })
    return { promise, resolve }
  }
  const never = () => new Promise<never>(() => {})
  const clickCancel = async () => {
    await wrapper.findAll('button').find(b => b.text() === t('ORDERS_CANCEL'))!.trigger('click')
    await flushPromises()
  }
  const clickDelete = async () => {
    iconButton('mdi-delete').click()
    await flushPromises()
  }

  // แต่ละแถว: หน้า, path ฐาน, ผู้ใช้, mock ดึง entity (id ที่ระบุจะค้างไม่ตอบ), mutation ที่ต้องถูกเรียก, วิธีเปิด confirmation
  const cases = [
    {
      name: 'BookDetailPage delete', component: BookDetailPage, base: '/books', user: admin, mutation: () => vi.mocked(deleteBook),
      load: (pendingId?: string) => vi.mocked(getBook).mockImplementation(async (id: string) => (id === pendingId ? never() : makeBook({ id, title: `Book ${id}`, authorId: 'a1' }))),
      open: clickDelete, listRoute: 'BooksPage'
    },
    {
      name: 'AuthorDetailPage delete', component: AuthorDetailPage, base: '/authors', user: admin, mutation: () => vi.mocked(deleteAuthor),
      load: (pendingId?: string) => vi.mocked(getAuthor).mockImplementation(async (id: string) => (id === pendingId ? never() : makeAuthor({ id, name: `Author ${id}` }))),
      open: clickDelete, listRoute: 'AuthorsPage'
    },
    {
      name: 'CustomerDetailPage delete', component: CustomerDetailPage, base: '/customers', user: admin, mutation: () => vi.mocked(deleteCustomer),
      load: (pendingId?: string) => vi.mocked(getCustomer).mockImplementation(async (id: string) => (id === pendingId ? never() : makeCustomer({ id, name: `Customer ${id}` }))),
      open: clickDelete, listRoute: 'CustomersPage'
    },
    {
      name: 'OrderDetailPage cancel', component: OrderDetailPage, base: '/orders', user: customer, mutation: () => vi.mocked(cancelOrder),
      load: (pendingId?: string) => vi.mocked(getOrder).mockImplementation(async (id: string) => (id === pendingId ? never() : makeOrder({ id, customerId: 'customer-1', status: 'pending' }))),
      open: clickCancel, listRoute: null
    }
  ]

  beforeEach(() => {
    vi.mocked(getAuthor).mockResolvedValue(makeAuthor({ id: 'a1' }))
    vi.mocked(getBook).mockImplementation(async (id: string) => makeBook({ id }))
    for (const mutation of [deleteBook, deleteAuthor, deleteCustomer, cancelOrder]) vi.mocked(mutation).mockResolvedValue({} as never)
  })

  describe.each(cases)('$name', ({ component, base, user, mutation, load, open, listRoute }) => {
    it('closes the dialog and mutates nothing when the route moves to another entity before the user confirms', async () => {
      load()
      await mount(component, `${base}/A`, user)
      await open()
      expect(confirmation().alert).toBe(true)

      await wrapper.router.push(`${base}/B`)
      await flushPromises()
      confirmation().confirm() // ผู้ใช้กดยืนยันช้า (dialog ของ A ถูกปิดไปแล้ว ต้องไม่มีผลอะไร)
      await flushPromises()

      expect(confirmation().alert).toBe(false)
      expect(mutation()).not.toHaveBeenCalled()
    })

    it('does not close a dialog that someone else opened in the meantime', async () => {
      load()
      await mount(component, `${base}/A`, user)
      await open()
      void confirmation().calling({ name: 'something-else', title: 'Else', image: 'confirmation-warning' })

      await wrapper.router.push(`${base}/B`)
      await flushPromises()

      expect(confirmation().alert).toBe(true)
      expect(confirmation().name).toBe('something-else')
      confirmation().close()
    })

    it('closes its own dialog when the page is left', async () => {
      load()
      await mount(component, `${base}/A`, user)
      await open()

      wrapper.unmount()

      expect(confirmation().alert).toBe(false)
      expect(mutation()).not.toHaveBeenCalled()
    })

    it('uses the confirmed entity\'s id even if the route moves on while the request is in flight (new entity still loading)', async () => {
      load('B')
      const request = deferred<never>()
      mutation().mockReturnValue(request.promise as never)
      await mount(component, `${base}/A`, user)
      await open()

      confirmation().confirm()
      await flushPromises()
      expect(mutation()).toHaveBeenCalledTimes(1)
      expect(mutation()).toHaveBeenCalledWith('A')

      await wrapper.router.push(`${base}/B`) // B ยังโหลดอยู่ (entity เป็น null) — ต้องไม่ TypeError
      await flushPromises()
      request.resolve({} as never)
      await flushPromises()

      expect(mutation()).toHaveBeenCalledTimes(1)
      // ผู้ใช้ย้ายไปแล้ว ต้องไม่ถูกลากกลับไปหน้ารายการ
      expect(wrapper.router.currentRoute.value.path).toBe(`${base}/B`)
      if (listRoute) expect(wrapper.router.currentRoute.value.name).not.toBe(listRoute)
    })

    it('still mutates the confirmed entity in the normal flow (same route)', async () => {
      load()
      await mount(component, `${base}/A`, user)
      await open()

      confirmation().confirm()
      await flushPromises()

      expect(mutation()).toHaveBeenCalledWith('A')
      if (listRoute) await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe(listRoute))
    })
  })
})

// อัปเดตสถานะออเดอร์ที่ล้มเหลวหลังผู้ใช้ย้ายไปออเดอร์อื่น: error path ต้องไม่พังเพราะ order.value เป็น null
// และต้องไม่ rollback selector ของออเดอร์ใหม่ด้วยสถานะของออเดอร์เก่า
describe('OrderDetailPage: status update that fails after navigating to another order', () => {
  const statusSelect = () => wrapper.findComponent({ name: 'VSelect' })
  function deferred<T> () {
    let resolve!: (value: T) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
    return { promise, resolve, reject }
  }

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getBook).mockImplementation(async (id: string) => makeBook({ id }))
  })

  async function startUpdateOfA (orderB: Promise<never> | ReturnType<typeof makeOrder>) {
    const update = deferred<never>()
    vi.mocked(updateOrderStatus).mockReturnValue(update.promise as never)
    vi.mocked(getOrder).mockImplementation(async (id: string) => (id === 'A' ? makeOrder({ id: 'A', status: 'pending' }) : orderB))
    await mount(OrderDetailPage, '/orders/A', admin)
    statusSelect().vm.$emit('update:modelValue', 'delivered')
    await flushPromises()
    expect(updateOrderStatus).toHaveBeenCalledWith('A', 'delivered')
    return update
  }

  it('reports the error instead of throwing when the new order is still loading', async () => {
    const update = await startUpdateOfA(new Promise<never>(() => {}))

    await wrapper.router.push('/orders/B') // B กำลังโหลด: order.value เป็น null
    await flushPromises()
    update.reject(new Error('invalid transition'))
    await flushPromises()

    expect(toast().type).toBe('error')
    expect(toast().message).toContain('invalid transition')
  })

  it('does not roll the selector of the new order back to the old order\'s status', async () => {
    const update = await startUpdateOfA(makeOrder({ id: 'B', status: 'shipped' }))

    await wrapper.router.push('/orders/B')
    await flushPromises()
    expect(statusSelect().props('modelValue')).toBe('shipped')
    update.reject(new Error('invalid transition'))
    await flushPromises()

    expect(statusSelect().props('modelValue')).toBe('shipped')
    expect(toast().message).toContain('invalid transition')
  })

  it('still rolls back and reports when the user stayed on the same order', async () => {
    const update = await startUpdateOfA(makeOrder({ id: 'B' }))

    update.reject(new Error('invalid transition'))
    await flushPromises()

    expect(statusSelect().props('modelValue')).toBe('pending')
    expect(toast().message).toContain('invalid transition')
  })
})
