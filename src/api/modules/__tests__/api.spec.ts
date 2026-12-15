// เทสต์ชั้น <domain>.api.ts ทุกโมดูลกับ axios instance จริง (client.ts) โดยแทนที่แค่ adapter ที่ปลายทาง
// จึงตรวจได้จริงว่า "ยิง method/URL/params/body อะไรออกไป" และ "แกะ envelope + mapper แล้วได้อะไรกลับมา"
// ถ้า backend เปลี่ยน path หรือใครแก้ URL ผิด เทสต์ตรงนี้จะพังก่อนถึงมือผู้ใช้
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { http, getAccessToken, setAccessToken } from '@/api/client'
import * as books from '../books/books.api'
import * as authors from '../authors/authors.api'
import * as customers from '../customers/customers.api'
import * as orders from '../orders/orders.api'
import * as auth from '../auth/auth.api'

interface Sent { method?: string, url?: string, params?: unknown, data?: unknown }

// ติดตั้ง adapter ปลอมที่ตอบ { data: <payload> } ในรูป envelope ของ backend แล้วบันทึกสิ่งที่ถูกส่งออกไป
function respondWith (payload: unknown, status = 200) {
  const sent: Sent[] = []
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    sent.push({
      method: config.method,
      url: config.url,
      params: config.params,
      data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    })
    const response = {
      data: { data: payload, messageEn: 'ok', messageTh: 'ok', status },
      status,
      statusText: '',
      headers: {},
      config
    }
    if (status >= 400) throw new AxiosError('failed', 'ERR_BAD_REQUEST', config, undefined, response as never)
    return response as never
  }
  http.defaults.adapter = adapter
  return sent
}

const pagination = { page: 1, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  setAccessToken(null)
})

describe('books.api', () => {
  const dto = { id: 'b1', title: 'Clean Code', price: '450.50', stock: 3, authorId: 'a1' }

  it('getBooks: GET /v1/books with params, converts every price string to a number', async () => {
    const sent = respondWith({ items: [dto, { ...dto, id: 'b2', price: '10' }], pagination })

    const result = await books.getBooks({ page: 2, limit: 12, search: 'clean' })

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/books', params: { page: 2, limit: 12, search: 'clean' } })
    expect(result.items.map(book => book.price)).toEqual([450.5, 10])
    expect(result.pagination).toEqual(pagination)
  })

  it('getBook: GET /v1/books/:id', async () => {
    const sent = respondWith(dto)

    const book = await books.getBook('b1')

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/books/b1' })
    expect(book).toMatchObject({ id: 'b1', price: 450.5 })
  })

  it('createBook: POST /v1/books with the payload', async () => {
    const sent = respondWith(dto)
    const payload = { title: 'Clean Code', price: '450.50', stock: 3, authorId: 'a1' } as never

    await books.createBook(payload)

    expect(sent[0]).toMatchObject({ method: 'post', url: '/v1/books', data: payload })
  })

  it('updateBook: PATCH /v1/books/:id', async () => {
    const sent = respondWith(dto)

    await books.updateBook('b1', { stock: 9 } as never)

    expect(sent[0]).toMatchObject({ method: 'patch', url: '/v1/books/b1', data: { stock: 9 } })
  })

  it('deleteBook: DELETE /v1/books/:id', async () => {
    const sent = respondWith(dto)

    await books.deleteBook('b1')

    expect(sent[0]).toMatchObject({ method: 'delete', url: '/v1/books/b1' })
  })

  it('forwards the AbortSignal to the request', async () => {
    let received: AbortSignal | undefined
    http.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      received = config.signal as AbortSignal
      return { data: { data: dto }, status: 200, statusText: '', headers: {}, config } as never
    }) as AxiosAdapter
    const controller = new AbortController()

    await books.getBook('b1', { signal: controller.signal })

    expect(received).toBe(controller.signal)
  })

  it('rethrows the original error (after logging it) so callers can handle it', async () => {
    respondWith({}, 404)

    await expect(books.getBook('missing')).rejects.toMatchObject({ response: { status: 404 } })
    expect(console.error).toHaveBeenCalled()
  })
})

describe('authors.api', () => {
  const author = { id: 'a1', name: 'Robert Martin', email: 'bob@example.com' }

  it('getAuthors: GET /v1/authors and returns the page as-is', async () => {
    const sent = respondWith({ items: [author], pagination })

    const result = await authors.getAuthors({ page: 1, limit: 20, search: 'bob' })

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/authors', params: { page: 1, limit: 20, search: 'bob' } })
    expect(result.items).toEqual([author])
  })

  it.each([
    ['getAuthor', () => authors.getAuthor('a1'), 'get', '/v1/authors/a1', undefined],
    ['createAuthor', () => authors.createAuthor({ name: 'N', email: 'n@e.co' }), 'post', '/v1/authors', { name: 'N', email: 'n@e.co' }],
    ['updateAuthor', () => authors.updateAuthor('a1', { name: 'X' }), 'patch', '/v1/authors/a1', { name: 'X' }],
    ['deleteAuthor', () => authors.deleteAuthor('a1'), 'delete', '/v1/authors/a1', undefined]
  ] as const)('%s uses %s %s', async (_name, call, method, url, body) => {
    const sent = respondWith(author)

    expect(await call()).toEqual(author)

    expect(sent[0]).toMatchObject({ method, url })
    if (body) expect(sent[0].data).toEqual(body)
  })
})

describe('customers.api', () => {
  const customer = { id: 'c1', name: 'Alice', email: 'alice@example.com', role: 'customer' }

  it('getCustomers: GET /v1/customers with params', async () => {
    const sent = respondWith({ items: [customer], pagination })

    await customers.getCustomers({ page: 3, limit: 10, search: 'ali' })

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/customers', params: { page: 3, limit: 10, search: 'ali' } })
  })

  it.each([
    ['getCustomer', () => customers.getCustomer('c1'), 'get', '/v1/customers/c1'],
    ['createCustomer', () => customers.createCustomer({ name: 'A', email: 'a@e.co', password: 'longenough', role: 'customer' } as never), 'post', '/v1/customers'],
    ['updateCustomer', () => customers.updateCustomer('c1', { name: 'B' }), 'patch', '/v1/customers/c1'],
    ['deleteCustomer', () => customers.deleteCustomer('c1'), 'delete', '/v1/customers/c1']
  ] as const)('%s uses %s %s', async (_name, call, method, url) => {
    const sent = respondWith(customer)

    expect(await call()).toEqual(customer)

    expect(sent[0]).toMatchObject({ method, url })
  })
})

describe('orders.api', () => {
  const dto = {
    id: 'o1',
    status: 'pending',
    items: [{ id: 'i1', bookId: 'b1', quantity: 2, priceAtPurchase: '450.50' }]
  }

  it('getOrders: GET /v1/orders with status filter, mapping item prices to numbers', async () => {
    const sent = respondWith({ items: [dto], pagination })

    const result = await orders.getOrders({ page: 1, limit: 10, status: 'pending' })

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/orders', params: { page: 1, limit: 10, status: 'pending' } })
    expect(result.items[0].items![0].priceAtPurchase).toBe(450.5)
  })

  it('getOrder: GET /v1/orders/:id', async () => {
    const sent = respondWith(dto)

    const order = await orders.getOrder('o1')

    expect(sent[0]).toMatchObject({ method: 'get', url: '/v1/orders/o1' })
    expect(order.items![0].priceAtPurchase).toBe(450.5)
  })

  it('createOrder: POST /v1/orders with the items', async () => {
    const sent = respondWith(dto)

    await orders.createOrder({ items: [{ bookId: 'b1', quantity: 2 }] })

    expect(sent[0]).toMatchObject({ method: 'post', url: '/v1/orders', data: { items: [{ bookId: 'b1', quantity: 2 }] } })
  })

  it('updateOrderStatus: PATCH /v1/orders/:id/status with { status }', async () => {
    const sent = respondWith(dto)

    await orders.updateOrderStatus('o1', 'shipped')

    expect(sent[0]).toMatchObject({ method: 'patch', url: '/v1/orders/o1/status', data: { status: 'shipped' } })
  })

  it('cancelOrder: PATCH /v1/orders/:id/cancel with no body', async () => {
    const sent = respondWith({ ...dto, status: 'cancelled' })

    const order = await orders.cancelOrder('o1')

    expect(sent[0]).toMatchObject({ method: 'patch', url: '/v1/orders/o1/cancel' })
    expect(sent[0].data).toBeUndefined()
    expect(order.status).toBe('cancelled')
  })
})

describe('auth.api', () => {
  const profile = { id: 'u1', name: 'Bean', email: 'bean@example.com', role: 'customer' }

  it('login: POST /v1/auth/login, renames profile -> user and keeps the access token in memory', async () => {
    const sent = respondWith({ accessToken: 'tok-123', profile })

    const session = await auth.login({ email: 'bean@example.com', password: 'secret' })

    expect(sent[0]).toMatchObject({ method: 'post', url: '/v1/auth/login', data: { email: 'bean@example.com', password: 'secret' } })
    expect(session).toEqual({ user: profile, accessToken: 'tok-123' })
    expect(getAccessToken()).toBe('tok-123')
  })

  it('a failed login does not set a token', async () => {
    respondWith({}, 401)

    await expect(auth.login({ email: 'a@b.co', password: 'wrong' })).rejects.toBeTruthy()

    expect(getAccessToken()).toBeNull()
  })

  it.each([
    ['register', () => auth.register({ name: 'N', email: 'n@e.co', password: 'longenough' } as never), 'post', '/v1/auth/register'],
    ['logout', () => auth.logout(), 'post', '/v1/auth/logout'],
    ['getMe', () => auth.getMe(), 'get', '/v1/auth/me'],
    ['updateMe', () => auth.updateMe({ name: 'New' }), 'patch', '/v1/auth/me'],
    ['changePassword', () => auth.changePassword({ oldPassword: 'a', newPassword: 'b' } as never), 'patch', '/v1/auth/me/password']
  ] as const)('%s uses %s %s', async (_name, call, method, url) => {
    const sent = respondWith(profile)

    await call()

    expect(sent[0]).toMatchObject({ method, url })
  })
})
