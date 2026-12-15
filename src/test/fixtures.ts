// ข้อมูลตัวอย่างสำหรับเทสต์ — factory รับ override ได้ เพื่อให้แต่ละเทสต์ระบุเฉพาะ field ที่สนใจ
import type { BookModel } from '@/api/modules/books/books.types'
import type { Author } from '@/api/modules/authors/authors.types'
import type { Customer } from '@/api/modules/customers/customers.types'
import type { OrderModel } from '@/api/modules/orders/orders.types'
import type { PaginatedData } from '@/api/types'

export function makeBook (overrides: Partial<BookModel> = {}): BookModel {
  return {
    id: 'book-1',
    title: 'Clean Code',
    price: 450,
    stock: 5,
    detail: null,
    image: null,
    authorId: 'author-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  } as BookModel
}

export function makeAuthor (overrides: Partial<Author> = {}): Author {
  return {
    id: 'author-1',
    name: 'Robert Martin',
    email: 'bob@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

export function makeCustomer (overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'customer-1',
    name: 'Alice',
    email: 'alice@example.com',
    role: 'customer',
    phoneNumber: '0812345678',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  } as Customer
}

export function makeOrder (overrides: Partial<OrderModel> = {}): OrderModel {
  return {
    id: 'order-1',
    customerId: 'customer-1',
    status: 'pending',
    createdAt: '2026-01-01T10:30:00.000Z',
    updatedAt: '2026-01-01T10:30:00.000Z',
    items: [
      { id: 'item-1', orderId: 'order-1', bookId: 'book-1', quantity: 2, priceAtPurchase: 450 },
      { id: 'item-2', orderId: 'order-1', bookId: 'book-2', quantity: 1, priceAtPurchase: 300 }
    ],
    ...overrides
  } as OrderModel
}

// ห่อรายการเป็นรูป response ของ list endpoint (items + pagination)
export function paginated<T> (items: T[], totalPages = 1, page = 1): PaginatedData<T> {
  return {
    items,
    pagination: {
      page,
      limit: 12,
      totalItems: items.length,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  }
}

export const admin = makeCustomer({ id: 'admin-1', name: 'Boss', email: 'boss@example.com', role: 'admin' })
export const customer = makeCustomer()
