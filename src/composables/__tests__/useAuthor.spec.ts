// เทสต์เหมือน useBook.spec.ts ทุกกระเบียดนิ้ว (fetch entity เดียว) แค่เปลี่ยน book -> author —
// ดูคอมเมนต์อธิบายละเอียดที่ useBook.spec.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useAuthor } from '../useAuthor'
import { getAuthor } from '@/api/modules/authors/authors.api'
import type { Author } from '@/api/modules/authors/authors.types'

vi.mock('@/api/modules/authors/authors.api', () => ({
  getAuthor: vi.fn()
}))

const author: Author = {
  id: 'author-1',
  name: 'David Kim',
  email: 'david@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
}

async function flush () {
  await nextTick()
  await nextTick()
}

describe('useAuthor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches the author by id on init', async () => {
    vi.mocked(getAuthor).mockResolvedValue(author)

    const { author: result, loading, error } = useAuthor('author-1')
    await flush()

    expect(getAuthor).toHaveBeenCalledWith('author-1', { signal: expect.any(AbortSignal) })
    expect(result.value).toEqual(author)
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('captures fetch errors without throwing', async () => {
    vi.mocked(getAuthor).mockRejectedValue(new Error('not found'))

    const { author: result, loading, error } = useAuthor('missing')
    await flush()

    expect(error.value).toBeInstanceOf(Error)
    expect(result.value).toBeNull()
    expect(loading.value).toBe(false)
  })

  it('fetchAuthor can be called again to refetch', async () => {
    vi.mocked(getAuthor).mockResolvedValue(author)

    const { fetchAuthor } = useAuthor('author-1')
    await flush()
    await fetchAuthor()

    expect(getAuthor).toHaveBeenCalledTimes(2)
  })
})
