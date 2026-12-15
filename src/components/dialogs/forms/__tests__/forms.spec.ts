// เทสต์ form dialog ทั้ง 4 (Author / Book / Customer / Profile) — pattern เดียวกัน:
//   เปิด dialog -> prefill ตาม prop -> validate -> emit('save') เฉพาะเมื่อ valid
// หมายเหตุ: ฟอร์มเติมค่า "ตอน dialog เปลี่ยนเป็นเปิด" (watch ไม่ immediate) จึงต้อง mount แบบปิดก่อน
// แล้ว setProps({ modelValue: true })
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, bodyText, buttonByText, inputValue, typeInto, resetBody, flushPromises, t } from '@/test/mount'
import AuthorFormDialog from '../AuthorFormDialog.vue'
import BookFormDialog from '../BookFormDialog.vue'
import CustomerFormDialog from '../CustomerFormDialog.vue'
import ProfileFormDialog from '../ProfileFormDialog.vue'
import { getAuthors, getAuthor } from '@/api/modules/authors/authors.api'
import type { Author } from '@/api/modules/authors/authors.types'
import type { BookModel } from '@/api/modules/books/books.types'
import type { Customer } from '@/api/modules/customers/customers.types'

vi.mock('@/api/modules/authors/authors.api', () => ({
  getAuthors: vi.fn(),
  getAuthor: vi.fn()
}))

let wrapper: VueWrapper

async function openDialog (component: Parameters<typeof mountWithPlugins>[0], props: Record<string, unknown> = {}) {
  wrapper = mountWithPlugins(component, { props: { modelValue: false, ...props } } as never)
  await wrapper.setProps({ modelValue: true })
  await flushPromises()
}

async function confirm () {
  buttonByText('Confirm')!.click()
  await flushPromises()
}

beforeEach(() => {
  vi.mocked(getAuthors).mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } } as never)
})
afterEach(() => {
  wrapper?.unmount()
  resetBody()
  vi.clearAllMocks()
})

describe('AuthorFormDialog', () => {
  const author: Author = {
    id: 'a1',
    name: 'David Kim',
    email: 'david@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }

  it('opens empty in add mode', async () => {
    await openDialog(AuthorFormDialog)

    expect(bodyText()).toContain(t('AUTHORS_ADD'))
    expect(inputValue('#author-name')).toBe('')
    expect(inputValue('#author-email')).toBe('')
  })

  it('prefills in edit mode', async () => {
    await openDialog(AuthorFormDialog, { author })

    expect(bodyText()).toContain(t('AUTHORS_EDIT'))
    expect(inputValue('#author-name')).toBe('David Kim')
    expect(inputValue('#author-email')).toBe('david@example.com')
  })

  it('blocks saving and shows required errors when empty', async () => {
    await openDialog(AuthorFormDialog)
    await confirm()

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(bodyText()).toContain(t('AUTHORS_FIELD_NAME_REQUIRED'))
    expect(bodyText()).toContain(t('AUTHORS_FIELD_EMAIL_REQUIRED'))
  })

  it('rejects a malformed email', async () => {
    await openDialog(AuthorFormDialog)
    await typeInto('#author-name', 'David')
    await typeInto('#author-email', 'not-an-email')
    await confirm()

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(bodyText()).toContain(t('AUTHORS_FIELD_EMAIL_INVALID'))
  })

  it('emits save with the typed values when valid', async () => {
    await openDialog(AuthorFormDialog)
    await typeInto('#author-name', 'David')
    await typeInto('#author-email', 'd@example.com')
    await confirm()

    expect(wrapper.emitted('save')).toEqual([[{ name: 'David', email: 'd@example.com' }]])
  })

  it('resets to the current author each time it is reopened', async () => {
    await openDialog(AuthorFormDialog, { author })
    await typeInto('#author-name', 'Edited but not saved')

    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(inputValue('#author-name')).toBe('David Kim')
  })

  it('closes (update:modelValue false) when Cancel is clicked', async () => {
    await openDialog(AuthorFormDialog)
    buttonByText('Cancel')!.click()

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })
})

describe('ProfileFormDialog', () => {
  const profile = { id: 'u1', name: 'Bean', phoneNumber: '0812345678', email: 'b@example.com', role: 'customer' } as Customer

  it('prefills name and phone from the profile', async () => {
    await openDialog(ProfileFormDialog, { profile })

    expect(inputValue('#profile-name')).toBe('Bean')
    expect(inputValue('#profile-phone')).toBe('0812345678')
  })

  it('requires a name', async () => {
    await openDialog(ProfileFormDialog, { profile: { ...profile, name: '' } })
    await confirm()

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(bodyText()).toContain(t('CUSTOMERS_FIELD_NAME_REQUIRED'))
  })

  it('emits save, turning an empty phone into undefined', async () => {
    await openDialog(ProfileFormDialog, { profile })
    await typeInto('#profile-phone', '')
    await confirm()

    expect(wrapper.emitted('save')).toEqual([[{ name: 'Bean', phoneNumber: undefined }]])
  })
})

describe('CustomerFormDialog', () => {
  const customer = { id: 'c1', name: 'Alice', phoneNumber: '0899999999', email: 'a@example.com', role: 'customer' } as Customer

  describe('add mode', () => {
    it('shows name, email, password, role and phone', async () => {
      await openDialog(CustomerFormDialog)

      for (const id of ['#customer-name', '#customer-email', '#customer-password', '#customer-phone']) {
        expect(inputValue(id), id).toBeDefined()
      }
      expect(bodyText()).toContain(t('CUSTOMERS_FIELD_ROLE'))
    })

    it('validates required fields', async () => {
      await openDialog(CustomerFormDialog)
      await confirm()

      expect(wrapper.emitted('save')).toBeUndefined()
      expect(bodyText()).toContain(t('CUSTOMERS_FIELD_NAME_REQUIRED'))
      expect(bodyText()).toContain(t('CUSTOMERS_FIELD_EMAIL_REQUIRED'))
      expect(bodyText()).toContain(t('CUSTOMERS_FIELD_PASSWORD_REQUIRED'))
    })

    it('rejects a password shorter than 8 characters', async () => {
      await openDialog(CustomerFormDialog)
      await typeInto('#customer-name', 'Alice')
      await typeInto('#customer-email', 'a@example.com')
      await typeInto('#customer-password', 'short')
      await confirm()

      expect(wrapper.emitted('save')).toBeUndefined()
      expect(bodyText()).toContain(t('CUSTOMERS_FIELD_PASSWORD_INVALID'))
    })

    it('emits the full create payload with role defaulting to customer', async () => {
      await openDialog(CustomerFormDialog)
      await typeInto('#customer-name', 'Alice')
      await typeInto('#customer-email', 'a@example.com')
      await typeInto('#customer-password', 'longenough')
      await confirm()

      expect(wrapper.emitted('save')).toEqual([[{
        name: 'Alice',
        email: 'a@example.com',
        password: 'longenough',
        phoneNumber: undefined,
        role: 'customer'
      }]])
    })
  })

  describe('edit mode', () => {
    it('hides email, password and role, and prefills name and phone', async () => {
      await openDialog(CustomerFormDialog, { customer })

      expect(inputValue('#customer-email')).toBeUndefined()
      expect(inputValue('#customer-password')).toBeUndefined()
      expect(bodyText()).not.toContain(t('CUSTOMERS_FIELD_ROLE'))
      expect(inputValue('#customer-name')).toBe('Alice')
      expect(inputValue('#customer-phone')).toBe('0899999999')
    })

    it('emits only name and phone (no credentials)', async () => {
      await openDialog(CustomerFormDialog, { customer })
      await typeInto('#customer-name', 'Alice Renamed')
      await confirm()

      expect(wrapper.emitted('save')).toEqual([[{ name: 'Alice Renamed', phoneNumber: '0899999999' }]])
    })
  })
})

describe('BookFormDialog', () => {
  const author: Author = { id: 'a1', name: 'David Kim', email: 'd@example.com', createdAt: '', updatedAt: '' }
  const book = { id: 'b1', title: 'Clean Code', price: 100, stock: 5, authorId: 'a1', detail: null, image: null } as BookModel

  beforeEach(() => {
    vi.mocked(getAuthors).mockResolvedValue({ items: [author], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } as never)
  })

  it('opens empty in add mode and loads the first page of authors', async () => {
    await openDialog(BookFormDialog)

    expect(bodyText()).toContain(t('BOOKS_ADD'))
    expect(inputValue('#book-title')).toBe('')
    expect(getAuthors).toHaveBeenCalledWith({ page: 1, limit: 20, search: undefined })
  })

  it('prefills in edit mode', async () => {
    await openDialog(BookFormDialog, { book })

    expect(bodyText()).toContain(t('BOOKS_EDIT'))
    expect(inputValue('#book-title')).toBe('Clean Code')
    expect(inputValue('#book-price')).toBe('100')
    expect(inputValue('#book-stock')).toBe('5')
  })

  it('fetches the book author separately when it is not on the first page of results', async () => {
    const other = { ...author, id: 'other' }
    vi.mocked(getAuthors).mockResolvedValue({ items: [other], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } as never)
    vi.mocked(getAuthor).mockResolvedValue(author)

    await openDialog(BookFormDialog, { book })

    expect(getAuthor).toHaveBeenCalledWith('a1')
  })

  it('does not fetch the author separately when it is already in the options', async () => {
    await openDialog(BookFormDialog, { book })

    expect(getAuthor).not.toHaveBeenCalled()
  })

  it('blocks saving with no title or author', async () => {
    await openDialog(BookFormDialog)
    await confirm()

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(bodyText()).toContain(t('BOOKS_FIELD_TITLE_REQUIRED'))
    expect(bodyText()).toContain(t('BOOKS_FIELD_AUTHOR_REQUIRED'))
  })

  it('rejects a negative price or stock', async () => {
    await openDialog(BookFormDialog, { book })
    await typeInto('#book-price', '-1')
    await typeInto('#book-stock', '-5')
    await confirm()

    expect(wrapper.emitted('save')).toBeUndefined()
    expect(bodyText()).toContain(t('BOOKS_FIELD_PRICE_INVALID'))
    expect(bodyText()).toContain(t('BOOKS_FIELD_STOCK_INVALID'))
  })

  it('emits numbers (not strings) for price and stock when valid', async () => {
    await openDialog(BookFormDialog, { book })
    await typeInto('#book-title', 'Refactoring')
    await typeInto('#book-price', '250.5')
    await typeInto('#book-stock', '7')
    await confirm()

    expect(wrapper.emitted('save')).toEqual([[{ title: 'Refactoring', price: 250.5, stock: 7, authorId: 'a1' }]])
  })
})
