// เทสต์หน้า Authors — โครงเดียวกับ BooksPage.spec.ts (หน้า list + CRUD เหมือนกันทุกประการ) ดูคอมเมนต์ที่นั่น
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountPage, resetBody, flushPromises, t } from '@/test/mount'
import { makeAuthor, paginated, admin, customer } from '@/test/fixtures'
import AuthorsPage from '../AuthorsPage.vue'
import AuthorFormDialog from '@/components/dialogs/forms/AuthorFormDialog.vue'
import { getAuthors, createAuthor, updateAuthor, deleteAuthor } from '@/api/modules/authors/authors.api'
import { useSnackbarStore } from '@/stores/snackbar'
import { useConfirmationStore } from '@/stores/confirmation'

vi.mock('@/api/modules/authors/authors.api', () => ({
  getAuthors: vi.fn(), getAuthor: vi.fn(), createAuthor: vi.fn(), updateAuthor: vi.fn(), deleteAuthor: vi.fn()
}))

const authors = [makeAuthor({ id: 'a1', name: 'Robert Martin' }), makeAuthor({ id: 'a2', name: 'Martin Fowler', email: 'mf@example.com' })]

let wrapper: VueWrapper & { router: ReturnType<typeof import('@/test/mount').createTestRouter>, pinia: import('pinia').Pinia }

async function mountAuthors (user = customer) {
  wrapper = await mountPage(AuthorsPage, { user }) as typeof wrapper
  return wrapper
}

beforeEach(() => {
  vi.mocked(getAuthors).mockResolvedValue(paginated(authors))
})
afterEach(() => {
  vi.useRealTimers()
  wrapper?.unmount()
  resetBody()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('AuthorsPage: listing', () => {
  it('fetches the first page and renders a card per author', async () => {
    await mountAuthors()

    expect(getAuthors).toHaveBeenCalledWith({ page: 1, limit: 12, search: undefined }, { signal: expect.any(AbortSignal) })
    expect(wrapper.text()).toContain('Robert Martin')
    expect(wrapper.text()).toContain('mf@example.com')
  })

  it('shows skeletons while loading', async () => {
    vi.mocked(getAuthors).mockReturnValue(new Promise(() => {}))
    await mountAuthors()

    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(8)
  })

  it('shows the empty message when there are no authors', async () => {
    vi.mocked(getAuthors).mockResolvedValue(paginated([]))
    await mountAuthors()

    expect(wrapper.text()).toContain(t('AUTHORS_EMPTY'))
  })

  it('on load failure shows an error alert (not the empty message) plus an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getAuthors).mockRejectedValue(new Error('backend down'))
    await mountAuthors()

    expect(wrapper.text()).toContain(t('AUTHORS_LOAD_ERROR'))
    expect(wrapper.text()).not.toContain(t('AUTHORS_EMPTY'))
    expect(useSnackbarStore(wrapper.pinia).message).toBe(`${t('AUTHORS_LOAD_ERROR')} backend down`)
  })

  it('navigates to the author detail page when a card is clicked', async () => {
    await mountAuthors()

    await wrapper.findAll('.v-card').find(card => card.text().includes('Martin Fowler'))!.trigger('click')

    await vi.waitFor(() => expect(wrapper.router.currentRoute.value.name).toBe('AuthorDetailPage'))
    expect(wrapper.router.currentRoute.value.params.id).toBe('a2')
  })
})

describe('AuthorsPage: search & pagination', () => {
  it('debounces search by 300ms and refetches with the term', async () => {
    await mountAuthors()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.mocked(getAuthors).mockClear()

    await wrapper.find('input').setValue('fowler')
    await vi.advanceTimersByTimeAsync(299)
    expect(getAuthors).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(getAuthors).toHaveBeenCalledWith({ page: 1, limit: 12, search: 'fowler' }, expect.anything())
  })

  it('shows pagination only for multiple pages and refetches on change', async () => {
    await mountAuthors()
    expect(wrapper.find('.v-pagination').exists()).toBe(false)
    wrapper.unmount()

    vi.mocked(getAuthors).mockResolvedValue(paginated(authors, 3))
    await mountAuthors()
    vi.mocked(getAuthors).mockClear()
    await wrapper.findAll('.v-pagination__item').find(item => item.text() === '3')!.find('button').trigger('click')
    await flushPromises()

    expect(getAuthors).toHaveBeenCalledWith({ page: 3, limit: 12, search: undefined }, expect.anything())
  })
})

describe('AuthorsPage: permissions', () => {
  it('customers cannot add, edit or delete', async () => {
    await mountAuthors(customer)

    expect(wrapper.text()).not.toContain(t('AUTHORS_ADD'))
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
  })

  it('admins can add, and every card has edit/delete', async () => {
    await mountAuthors(admin)

    expect(wrapper.text()).toContain(t('AUTHORS_ADD'))
    expect(wrapper.findAll('.mdi-pencil')).toHaveLength(2)
    expect(wrapper.findAll('.mdi-delete')).toHaveLength(2)
  })
})

describe('AuthorsPage: create / edit / delete (admin)', () => {
  const payload = { name: 'New Author', email: 'new@example.com' }
  const form = () => wrapper.findComponent(AuthorFormDialog)

  async function clickAdd () {
    await wrapper.findAll('button').find(b => b.text() === t('AUTHORS_ADD'))!.trigger('click')
    await flushPromises()
  }

  it('Add opens the dialog in add mode', async () => {
    await mountAuthors(admin)
    await clickAdd()

    expect(form().props('modelValue')).toBe(true)
    expect(form().props('author')).toBeNull()
  })

  it('saving a new author creates it, refetches, toasts success and closes', async () => {
    vi.mocked(createAuthor).mockResolvedValue(makeAuthor())
    await mountAuthors(admin)
    await clickAdd()
    vi.mocked(getAuthors).mockClear()

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(createAuthor).toHaveBeenCalledWith(payload)
    expect(getAuthors).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('AUTHORS_CREATE_SUCCESS'))
    expect(form().props('modelValue')).toBe(false)
  })

  it('Edit opens with that author and saving updates it by id', async () => {
    vi.mocked(updateAuthor).mockResolvedValue(makeAuthor())
    await mountAuthors(admin)

    await wrapper.findAll('.mdi-pencil')[1].element.closest('button')!.click()
    await flushPromises()
    expect(form().props('author')).toMatchObject({ id: 'a2' })

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(updateAuthor).toHaveBeenCalledWith('a2', payload)
    expect(createAuthor).not.toHaveBeenCalled()
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('AUTHORS_UPDATE_SUCCESS'))
  })

  it('a failed save keeps the dialog open and shows an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(createAuthor).mockRejectedValue(new Error('email taken'))
    await mountAuthors(admin)
    await clickAdd()

    form().vm.$emit('save', payload)
    await flushPromises()

    expect(form().props('modelValue')).toBe(true)
    expect(useSnackbarStore(wrapper.pinia).message).toContain('email taken')
    expect(form().props('loading')).toBe(false)
  })

  it('Delete confirms first (naming the author), then deletes and refetches', async () => {
    vi.mocked(deleteAuthor).mockResolvedValue(makeAuthor())
    await mountAuthors(admin)
    vi.mocked(getAuthors).mockClear()

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    const confirmation = useConfirmationStore(wrapper.pinia)
    expect(confirmation.description).toBe(t('AUTHORS_DELETE_CONFIRM_DESC', { name: 'Robert Martin' }))
    expect(deleteAuthor).not.toHaveBeenCalled()

    confirmation.confirm()
    await flushPromises()

    expect(deleteAuthor).toHaveBeenCalledWith('a1')
    expect(getAuthors).toHaveBeenCalledTimes(1)
    expect(useSnackbarStore(wrapper.pinia).message).toBe(t('AUTHORS_DELETE_SUCCESS'))
  })

  it('cancelling the confirmation deletes nothing', async () => {
    await mountAuthors(admin)

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).close()
    await flushPromises()

    expect(deleteAuthor).not.toHaveBeenCalled()
  })

  it('a failed delete shows an error snackbar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteAuthor).mockRejectedValue(new Error('has books'))
    await mountAuthors(admin)

    await wrapper.findAll('.mdi-delete')[0].element.closest('button')!.click()
    await flushPromises()
    useConfirmationStore(wrapper.pinia).confirm()
    await flushPromises()

    expect(useSnackbarStore(wrapper.pinia).message).toContain('has books')
  })
})
