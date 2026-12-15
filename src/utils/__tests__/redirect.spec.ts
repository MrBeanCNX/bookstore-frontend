// resolveRedirect คือด่านกัน open redirect หลัง login — เทสต์เน้นกรณีโจมตีจริงที่ต้องถูกปฏิเสธ
import { describe, it, expect } from 'vitest'
import { resolveRedirect } from '../redirect'

const HOME = { name: 'HomePage' }

describe('resolveRedirect', () => {
  it.each(['/books', '/orders/123', '/books?page=2', '/'])('accepts internal path %s', (path) => {
    expect(resolveRedirect(path)).toBe(path)
  })

  it.each([
    ['absolute URL', 'https://evil.com'],
    ['protocol-relative URL', '//evil.com'],
    ['backslash trick', '/\\evil.com'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['relative path without leading slash', 'books'],
    ['empty string', '']
  ])('falls back to Home for %s', (_label, value) => {
    expect(resolveRedirect(value)).toEqual(HOME)
  })

  it.each([undefined, null, 42, ['/books'], {}])('falls back to Home for non-string %o', (value) => {
    expect(resolveRedirect(value)).toEqual(HOME)
  })
})
