// client.ts ต้อง fail ทันทีเมื่อ env ของ API หาย ไม่ fallback ไป localhost เงียบๆ
import { describe, it, expect, vi, afterEach } from 'vitest'

describe('client.ts environment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('throws when VITE_API_DOMAIN is missing', async () => {
    vi.stubEnv('VITE_API_DOMAIN', '')
    vi.resetModules()
    await expect(import('../client')).rejects.toThrow(/VITE_API_DOMAIN/)
  })

  it('throws when VITE_API_PREFIX is missing', async () => {
    vi.stubEnv('VITE_API_PREFIX', '')
    vi.resetModules()
    await expect(import('../client')).rejects.toThrow(/VITE_API_PREFIX/)
  })

  it('builds baseURL from domain and prefix', async () => {
    vi.stubEnv('VITE_API_DOMAIN', 'https://api.example.com')
    vi.stubEnv('VITE_API_PREFIX', 'svc')
    vi.resetModules()
    const { http } = await import('../client')
    expect(http.defaults.baseURL).toBe('https://api.example.com/svc')
  })
})
