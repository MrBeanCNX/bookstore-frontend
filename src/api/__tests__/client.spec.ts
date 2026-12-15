// เทสต์ axios instance กลาง โดยไม่ยิง network จริง — แทนที่ adapter ด้วยตัวปลอมที่ตอบตามสคริปต์
// ครอบคลุม: แกะ envelope, แนบ Bearer, query serializer, และ flow auto-refresh เมื่อโดน 401
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { http, getAccessToken, setAccessToken, onAuthExpired, refreshAccessToken, StaleSessionError } from '../client'

type Reply = { status: number, data?: unknown }

// สร้าง adapter ปลอม: ตอบตาม handler ที่ส่งมา และบันทึกทุก request ไว้ให้ตรวจ
function useAdapter (handler: (config: InternalAxiosRequestConfig, call: number) => Reply | Promise<Reply>) {
  const calls: InternalAxiosRequestConfig[] = []
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config)
    // กัน retry วนไม่จบ: ถ้า interceptor เขียนผิดจนยิงซ้ำไม่หยุด ให้เทสต์ "พังทันที" แทนที่จะค้างจน timeout
    if (calls.length > 20) throw new Error('runaway request loop (more than 20 calls)')
    const reply = await handler(config, calls.length)
    const response = { data: reply.data, status: reply.status, statusText: '', headers: {}, config }
    if (reply.status >= 400) {
      throw new AxiosError(`status ${reply.status}`, 'ERR_BAD_REQUEST', config, undefined, response as never)
    }
    return response as never
  }
  http.defaults.adapter = adapter
  return calls
}

beforeEach(() => {
  setAccessToken(null)
  onAuthExpired(() => {})
})

describe('request interceptor', () => {
  it('does not attach Authorization when there is no token', async () => {
    const calls = useAdapter(() => ({ status: 200, data: {} }))
    await http.get('/v1/books')

    expect(calls[0].headers.Authorization).toBeUndefined()
  })

  it('attaches the in-memory token as a Bearer header', async () => {
    const calls = useAdapter(() => ({ status: 200, data: {} }))
    setAccessToken('abc')
    await http.get('/v1/books')

    expect(calls[0].headers.Authorization).toBe('Bearer abc')
  })
})

describe('query serializer', () => {
  it('skips undefined/null, expands arrays into repeated keys', async () => {
    const calls = useAdapter(() => ({ status: 200, data: {} }))
    await http.get('/v1/books', { params: { page: 1, search: undefined, status: null, tag: ['a', 'b'] } })

    const serialize = calls[0].paramsSerializer as { serialize: (p: Record<string, unknown>) => string }
    expect(serialize.serialize(calls[0].params)).toBe('page=1&tag=a&tag=b')
  })
})

describe('response interceptor: envelope', () => {
  it('unwraps { data, messageEn, messageTh, status } to just data', async () => {
    useAdapter(() => ({ status: 200, data: { data: { id: 1 }, messageEn: 'ok', messageTh: 'ok', status: 200 } }))
    const response = await http.get('/v1/books/1')

    expect(response.data).toEqual({ id: 1 })
  })

  it('leaves non-envelope bodies (arrays, primitives) untouched', async () => {
    useAdapter(() => ({ status: 200, data: [1, 2, 3] }))
    expect((await http.get('/x')).data).toEqual([1, 2, 3])
  })
})

describe('response interceptor: 401 refresh', () => {
  const envelope = (data: unknown) => ({ status: 200, data: { data } })

  it('refreshes once, then retries the original request with the new token', async () => {
    setAccessToken('old')
    const calls = useAdapter((config) => {
      if (config.url === '/v1/auth/refresh') return envelope({ accessToken: 'new' })
      return config.headers.Authorization === 'Bearer new' ? envelope({ id: 1 }) : { status: 401 }
    })

    const response = await http.get('/v1/books')

    expect(response.data).toEqual({ id: 1 })
    expect(getAccessToken()).toBe('new')
    expect(calls.map(c => c.url)).toEqual(['/v1/books', '/v1/auth/refresh', '/v1/books'])
  })

  it('shares a single refresh between concurrent 401s', async () => {
    setAccessToken('old')
    const calls = useAdapter(async (config) => {
      if (config.url === '/v1/auth/refresh') {
        await new Promise(resolve => setTimeout(resolve, 10))
        return envelope({ accessToken: 'new' })
      }
      return config.headers.Authorization === 'Bearer new' ? envelope({}) : { status: 401 }
    })

    await Promise.all([http.get('/v1/a'), http.get('/v1/b'), http.get('/v1/c')])

    expect(calls.filter(c => c.url === '/v1/auth/refresh')).toHaveLength(1)
  })

  it('on refresh failure: clears the token, fires the auth-expired handler and rejects with the original 401', async () => {
    setAccessToken('old')
    const expired = vi.fn()
    onAuthExpired(expired)
    useAdapter(() => ({ status: 401 }))

    await expect(http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 }, config: { url: '/v1/books' } })

    expect(getAccessToken()).toBeNull()
    expect(expired).toHaveBeenCalledTimes(1)
  })

  it('does not loop when the retried request is still 401', async () => {
    setAccessToken('old')
    const calls = useAdapter((config) => {
      if (config.url === '/v1/auth/refresh') return envelope({ accessToken: 'new' })
      return { status: 401 }
    })

    await expect(http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 } })

    // request, refresh, retry — แล้วหยุด (ไม่ refresh รอบสอง)
    expect(calls).toHaveLength(3)
  })

  it('treats a refresh reply without accessToken as a failed refresh', async () => {
    setAccessToken('old')
    const expired = vi.fn()
    onAuthExpired(expired)
    useAdapter(config => (config.url === '/v1/auth/refresh' ? envelope({}) : { status: 401 }))

    await expect(http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 } })

    expect(getAccessToken()).toBeNull()
    expect(expired).toHaveBeenCalledTimes(1)
  })

  it.each(['/v1/auth/login', '/v1/auth/register'])('never refreshes for %s (401 = wrong credentials)', async (url) => {
    setAccessToken('old')
    const calls = useAdapter(() => ({ status: 401 }))

    await expect(http.post(url)).rejects.toMatchObject({ response: { status: 401 } })
    expect(calls).toHaveLength(1)
  })

  // refresh ที่เริ่มใน session เก่าแล้ว response กลับมาหลังมี login/clear — ต้องไม่เขียนทับ token ของ session ใหม่
  // และถ้ามัน fail ก็ต้องไม่ไปล้าง token / เด้ง login ของ session ใหม่
  describe('a refresh that outlives its session', () => {
    function pendingRefresh () {
      let respond!: (reply: Reply) => void
      const reply = new Promise<Reply>((resolve) => { respond = resolve })
      const calls = useAdapter(config => (config.url === '/v1/auth/refresh' ? reply : { status: 401 }))
      return { calls, respond }
    }

    it('refreshAccessToken does not overwrite a token set by a newer login', async () => {
      const { respond } = pendingRefresh()
      const refresh = refreshAccessToken()

      setAccessToken('token-b') // login เป็นคนใหม่ระหว่างรอ
      respond(envelope({ accessToken: 'token-a' }))

      await expect(refresh).rejects.toBeInstanceOf(StaleSessionError)
      expect(getAccessToken()).toBe('token-b')
    })

    it('refreshAccessToken does not overwrite the token after the session was cleared', async () => {
      const { respond } = pendingRefresh()
      setAccessToken('token-a')
      const refresh = refreshAccessToken()

      setAccessToken(null) // clearSession
      respond(envelope({ accessToken: 'token-a2' }))

      await expect(refresh).rejects.toBeInstanceOf(StaleSessionError)
      expect(getAccessToken()).toBeNull()
    })

    it('a stale refresh failure does not clear the new token or fire the auth-expired handler', async () => {
      const expired = vi.fn()
      onAuthExpired(expired)
      setAccessToken('token-a')
      const { respond } = pendingRefresh()

      const request = http.get('/v1/books')
      await new Promise(resolve => setTimeout(resolve, 0))
      setAccessToken('token-b') // login เป็นคนใหม่ขณะ refresh ของ A ยังค้าง
      respond({ status: 401 })

      await expect(request).rejects.toMatchObject({ response: { status: 401 } })
      expect(getAccessToken()).toBe('token-b')
      expect(expired).not.toHaveBeenCalled()
    })

    it('a stale refresh success does not retry the request with the old session\'s token', async () => {
      setAccessToken('token-a')
      const { calls, respond } = pendingRefresh()

      const request = http.get('/v1/books')
      await new Promise(resolve => setTimeout(resolve, 0))
      setAccessToken('token-b')
      respond(envelope({ accessToken: 'token-a2' }))

      await expect(request).rejects.toMatchObject({ response: { status: 401 } })
      expect(getAccessToken()).toBe('token-b')
      expect(calls.filter(c => c.url === '/v1/books')).toHaveLength(1)
    })
  })

  it('does not refresh when there is no session at all', async () => {
    const calls = useAdapter(() => ({ status: 401 }))

    await expect(http.get('/v1/books')).rejects.toMatchObject({ response: { status: 401 } })
    expect(calls).toHaveLength(1)
  })

  it.each([403, 404, 500])('does not refresh for status %i', async (status) => {
    setAccessToken('old')
    const calls = useAdapter(() => ({ status }))

    await expect(http.get('/v1/books')).rejects.toMatchObject({ response: { status } })
    expect(calls).toHaveLength(1)
  })
})
