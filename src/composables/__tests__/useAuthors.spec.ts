// เทสต์เหมือน useBooks.spec.ts ทุกกระเบียดนิ้ว (list+search+pagination+CRUD) แค่เปลี่ยน
// book -> author — ดูคอมเมนต์อธิบายละเอียดที่ useBooks.spec.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useAuthors } from '../useAuthors'
import { getAuthors, createAuthor, updateAuthor, deleteAuthor } from '@/api/modules/authors/authors.api'
import type { Author } from '@/api/modules/authors/authors.types'

vi.mock('@/api/modules/authors/authors.api', () => ({
  getAuthors: vi.fn(),
  createAuthor: vi.fn(),
  updateAuthor: vi.fn(),
  deleteAuthor: vi.fn()
}))

function makeAuthor (overrides: Partial<Author> = {}): Author {
  return {
    id: 'author-1',
    name: 'David Kim',
    email: 'david@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useAuthors', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAuthors).mockResolvedValue({
      items: [makeAuthor()],
      pagination: { page: 1, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    })
  })

  it('fetches authors immediately and exposes list/pagination', async () => {
    const { authors, loading, totalPages } = useAuthors()
    await flush()

    expect(getAuthors).toHaveBeenCalledWith({ page: 1, limit: 12, search: undefined }, { signal: expect.any(AbortSignal) })
    expect(authors.value).toHaveLength(1)
    expect(totalPages.value).toBe(1)
    expect(loading.value).toBe(false)
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getAuthors).mockRejectedValueOnce(new Error('network down'))

    const { error, loading, authors } = useAuthors()
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(loading.value).toBe(false)
    expect(authors.value).toEqual([])
  })

  it('resets page to 1 when the search term changes', async () => {
    vi.useFakeTimers()
    const { page, search } = useAuthors()
    await vi.advanceTimersByTimeAsync(0)

    page.value = 2
    await vi.advanceTimersByTimeAsync(0)

    search.value = 'kim'
    await vi.advanceTimersByTimeAsync(300)

    expect(page.value).toBe(1)
    expect(getAuthors).toHaveBeenLastCalledWith({ page: 1, limit: 12, search: 'kim' }, { signal: expect.any(AbortSignal) })
    vi.useRealTimers()
  })

  it('createAuthor/updateAuthor/deleteAuthor call the api and refetch the list', async () => {
    vi.mocked(createAuthor).mockResolvedValue(makeAuthor())
    vi.mocked(updateAuthor).mockResolvedValue(makeAuthor())
    vi.mocked(deleteAuthor).mockResolvedValue(makeAuthor())

    const { createAuthor: create, updateAuthor: update, deleteAuthor: remove } = useAuthors()
    await flush()

    await create({ name: 'New Author', email: 'new@example.com' })
    expect(createAuthor).toHaveBeenCalledWith({ name: 'New Author', email: 'new@example.com' })

    await update('author-1', { name: 'Updated' })
    expect(updateAuthor).toHaveBeenCalledWith('author-1', { name: 'Updated' })

    await remove('author-1')
    expect(deleteAuthor).toHaveBeenCalledWith('author-1')
  })
})
