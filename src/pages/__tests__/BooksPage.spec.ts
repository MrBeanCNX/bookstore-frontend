// เทสต์หน้า Books แบบ integration: ใช้ composable/store/router จริง แทนที่เฉพาะชั้น API
// ครอบคลุม list / loading / empty / error / search / pagination / สิทธิ์ admin / เพิ่ม-แก้-ลบ
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeBook, paginated, admin, customer } from '@/test/fixtures'
import BooksPage from '../BooksPage.vue'
import BookFormDialog from '@/components/dialogs/forms/BookFormDialog.vue'
import { getBooks, createBook, updateBook, deleteBook } from '@/api/modules/books/books.api'
import { getAuthors } from '@/api/modules/authors/authors.api'
import { useSnackbarStore } from '@/stores/snackbar'
import { useConfirmationStore } from '@/stores/confirmation'

vi.mock('@/api/modules/books/books.api', () => ({ getBooks: vi.fn(), createBook: vi.fn(), updateBook: vi.fn(), deleteBook: vi.fn() }))
vi.mock('@/api/modules/authors/authors.api', () => ({ getAuthors: vi.fn(), getAuthor: vi.fn() }))

const books = [makeBook({ id: 'b1', title: 'Clean Code' }), makeBook({ id: 'b2', title: 'Refactoring', stock: 0 })]

let wrapper: VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }

async function mountBooks (user = customer, path?: string) {
  wrapper = await mountPage(BooksPage, { user, path }) as typeof wrapper
  return wrapper
}

beforeEach(() => {
  vi.mocked(getBooks).mockResolvedValue(paginated(books))
  vi.mocked(getAuthors).mockResolvedValue(paginated([]))
})
afterEach(() => {
  vi.useRealTimers()
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('BooksPage: listing', () => {
  it('fetches the first page (12 per page) and renders a card per book', async () => {
    await mountBooks()

    expect(getBooks).toHaveBeenCalledWith({ page: 1, limit: 12, search: undefined }, { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('Refactoring')
  })

  it('shows skeleton cards while loading and no empty message', async () => {
    vi.mocked(getBooks).mockReturnValue(new Promise(() => {}))
    await mountBooks()

    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(8)
    expect(wrapper.text()).not.toContain(t('BOOKS_EMPTY'))
  })

  it('shows the empty message when there are no books', async () => {
    vi.mocked(getBooks).mockResolvedValue(paginated([]))
    await mountBooks()

    expect(wrapper.text()).toContain(t('BOOKS_EMPTY'))
    expect(wrapper.find('.v-alert.text-error, .v-alert--variant-tonal').exists()).toBe(true)
  })

  // ที่มา: บั๊กเดิม — โหลดพังแล้วหน้าโชว์ "ไม่มีข้อมูล" ทั้งที่จริงคือโหลดไม่ได้
  it('on load failure shows an error alert (not the empty message) plus an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getBooks).mockRejectedValue(new Error('backend down'))
    await mountBooks()

    expect(wrapper.text()).toContain(t('BOOKS_LOAD_ERROR'))
    expect(wrapper.text()).not.toContain(t('BOOKS_EMPTY'))
    const snackbar = useSnackbarStore(wrapper.pinia)
    expect(snackbar.type).toBe('error')
    expect(snackbar.message).toBe(`${t('BOOKS_LOAD_ERROR')} backend down`)
  })

  it('navigates to the detail page when a card is clicked', async () => {
    await mountBooks()

    await wrapper.findAll('.v-card').find(card => card.text().includes('Refactoring'))!.trigger('click')
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('BookDetailPage'))
    expect(wrapper.router.currentRoute.value.params.id).toBe('b2')
  })
})

describe('BooksPage: search & pagination', () => {
  it('debounces search by 300ms, then refetches from page 1 with the term', async () => {
    await mountBooks()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.mocked(getBooks).mockClear()

    await wrapper.find('input').setValue('clean')
    await vi.advanceTimersByTimeAsync(299)
    expect(getBooks).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(getBooks).toHaveBeenCalledTimes(1)
    expect(getBooks).toHaveBeenCalledWith({ page: 1, limit: 12, search: 'clean' }, expect.anything())
  })

  it('hides pagination for a single page and shows it for several', async () => {
    await mountBooks()
    expect(wrapper.find('.v-pagination').exists()).toBe(false)
    wrapper.unmount()

    vi.mocked(getBooks).mockResolvedValue(paginated(books, 3))
    await mountBooks()
    expect(wrapper.find('.v-pagination').exists()).toBe(true)
  })

  it('refetches the chosen page when the pagination changes', async () => {
    vi.mocked(getBooks).mockResolvedValue(paginated(books, 3))
    await mountBooks()
    vi.mocked(getBooks).mockClear()

    await wrapper.findAll('.v-pagination__item').find(item => item.text() === '2')!.find('button').trigger('click')
    await flushPromises()

    expect(getBooks).toHaveBeenCalledWith({ page: 2, limit: 12, search: undefined }, expect.anything())
  })
})

describe('BooksPage: permissions', () => {
  it('customers see no add button and no edit/delete buttons', async () => {
    await mountBooks(customer)

    expect(wrapper.text()).not.toContain(t('BOOKS_ADD'))
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
    expect(wrapper.find('.mdi-delete').exists()).toBe(false)
  })

  it('admins see the add button and per-card edit/delete buttons', async () => {
    await mountBooks(admin)

    expect(wrapper.text()).toContain(t('BOOKS_ADD'))
    expect(wrapper.findAll('.mdi-pencil')).toHaveLength(2)
    expect(wrapper.findAll('.mdi-delete')).toHaveLength(2)
  })
})

describe('BooksPage: create / edit / delete (admin)', () => {
  const payload = { title: 'New Book', price: 100, stock: 3, authorId: 'author-1' }
  const form = () => wrapper.findComponent(BookFormDialog)

  async function clickAdd () {
    await wrapper.findAll('button').find(b => b.text() === t('BOOKS_ADD'))!.trigger('click')
    await flushPromises()
  }

  it('Add opens the dialog in add mode (no book being edited)', async () => {
    await mountBooks(admin)
    await clickAdd()

    expect(form().props('modelValue')).toBe(true)
    expect(form().props('book')).toBeNull()
  })

  it('saving a new book creates it, refetches the list, toasts success and closes the dialog', async () => {
    vi.mocked(createBook).mockResolvedValue(makeBook())
    await mountBooks(admin)
    await clickAdd()
    vi.mocked(getBooks).mockClear()

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(createBook).toHaveBeenCalledWith(payload)
    expect(getBooks).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('BOOKS_CREATE_SUCCESS'))
    expect(form().props('modelValue')).toBe(false)
  })

  it('Edit opens the dialog with that book and saving updates it by id', async () => {
    vi.mocked(updateBook).mockResolvedValue(makeBook())
    await mountBooks(admin)

    await wrapper.findAll('.mdi-pencil')[1].element.closest('button')!.click()
    await flushPromises()
    expect(form().props('book')).toMatchObject({ id: 'b2', title: 'Refactoring' })

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(updateBook).toHaveBeenCalledWith('b2', payload)
    expect(createBook).not.toHaveBeenCalled()
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('BOOKS_UPDATE_SUCCESS'))
  })

  it('a failed save keeps the dialog open and shows an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(createBook).mockRejectedValue(new Error('duplicate title'))
    await mountBooks(admin)
    await clickAdd()

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(form().props('modelValue')).toBe(true)
    expect(useSnackbarStore(wrapper.pinia).type).toBe('error')
    expect(useSnackbarStore(wrapper.pinia).message).toContain('duplicate title')
    expect(form().props('loading')).toBe(false)
  })

  it('Delete asks for confirmation naming the book, then deletes and refetches', async () => {
    vi.mocked(deleteBook).mockResolvedValue(makeBook())
    await mountBooks(admin)
    vi.mocked(getBooks).mockClear()

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()

    const confirmation = useConfirmationStore(wrapper.pinia)
    expect(confirmation.alert).toBe(true)
    expect(confirmation.description).toBe(t('BOOKS_DELETE_CONFIRM_DESC', { title: 'Clean Code' }))
    expect(deleteBook).not.toHaveBeenCalled()

    confirmation.confirm()
    await flushPromises()

    expect(deleteBook).toHaveBeenCalledWith('b1')
    expect(getBooks).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('BOOKS_DELETE_SUCCESS'))
  })

  it('cancelling the confirmation deletes nothing', async () => {
    await mountBooks(admin)

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).close()
    await flushPromises()

    expect(deleteBook).not.toHaveBeenCalled()
  })

  it('a failed delete shows an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteBook).mockRejectedValue(new Error('has orders'))
    await mountBooks(admin)

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).confirm()
    await flushPromises()

    expect(useSnackbarStore(wrapper.pinia).type).toBe('error')
    expect(useSnackbarStore(wrapper.pinia).message).toContain('has orders')
  })
})

// page/search อยู่ใน URL (?page=2&search=clean) — refresh/แชร์ลิงก์/back แล้วต้องกลับมาที่เดิม
describe('BooksPage: state in the URL', () => {
  it('starts from ?page and ?search in the URL', async () => {
    await mountBooks(customer, '/books?page=3&search=clean')

    expect(getBooks).toHaveBeenCalledTimes(1)
    expect(getBooks).toHaveBeenCalledWith({ page: 3, limit: 12, search: 'clean' }, expect.anything())
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('clean')
  })

  it('falls back to page 1 for a broken ?page', async () => {
    await mountBooks(customer, '/books?page=abc')

    expect(getBooks).toHaveBeenCalledWith({ page: 1, limit: 12, search: undefined }, expect.anything())
  })

  it('writes the page to the URL, and drops it again on page 1 (clean URL)', async () => {
    vi.mocked(getBooks).mockResolvedValue(paginated(books, 3))
    await mountBooks(customer, '/books')

    // router.replace จาก watcher เสร็จแบบ async — ใช้ waitFor แทนการเดาจำนวนรอบของ flushPromises
    await wrapper.findAll('.v-pagination__item').find(item => item.text() === '2')!.find('button').trigger('click')
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.query).toEqual({ page: '2' }))

    await wrapper.findAll('.v-pagination__item').find(item => item.text() === '1')!.find('button').trigger('click')
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.query).toEqual({}))
  })

  it('writes the search to the URL after the debounce, resetting the page', async () => {
    await mountBooks(customer, '/books?page=3')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    await wrapper.find('input').setValue('clean')
    await vi.advanceTimersByTimeAsync(299)
    expect(wrapper.router.currentRoute.value.query.search).toBeUndefined()

    await vi.advanceTimersByTimeAsync(1)
    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.query).toEqual({ search: 'clean' }))
  })

  it('follows the URL when it changes (back/forward)', async () => {
    await mountBooks(customer, '/books?page=2')
    vi.mocked(getBooks).mockClear()

    await wrapper.router.push('/books?page=4')
    await flushPromises()

    expect(getBooks).toHaveBeenCalledWith({ page: 4, limit: 12, search: undefined }, expect.anything())
  })

  it('does not refetch or touch state when navigating away to another page', async () => {
    await mountBooks(customer, '/books?page=2')
    vi.mocked(getBooks).mockClear()

    await wrapper.router.push('/orders')
    await flushPromises()

    expect(getBooks).not.toHaveBeenCalled()
    expect(wrapper.router.currentRoute.value.query).toEqual({})
  })
})
