// เทสต์ Pinia store (ต่าง Vitest setup เล็กน้อยจาก composable — ต้อง setActivePinia() ก่อนทุกเทสต์
// ไม่งั้น useCartStore() จะ error เพราะไม่มี pinia instance ให้ผูก)
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore, CartChangedError } from '../cart'
import { AxiosError } from 'axios'
import { createOrder } from '@/api/modules/orders/orders.api'
import { getBook } from '@/api/modules/books/books.api'
import { makeBook } from '@/test/fixtures'
import type { OrderModel } from '@/api/modules/orders/orders.types'

vi.mock('@/api/modules/orders/orders.api', () => ({
  createOrder: vi.fn()
}))
vi.mock('@/api/modules/books/books.api', () => ({ getBook: vi.fn() }))

const book = { id: 'book-1', title: 'Some Title', price: 100, stock: 3 }

describe('useCartStore', () => {
  beforeEach(() => {
    // สร้าง Pinia instance ใหม่ทุกเทสต์ (แทน setup ครั้งเดียว) เพื่อให้แต่ละเทสต์เริ่มด้วยตะกร้าว่าง
    // เปล่าเสมอ ไม่ปนเปื้อนจากเทสต์ก่อนหน้า (Pinia store เป็น singleton ผูกกับ instance ที่ active)
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('adds a book to the cart, incrementing quantity on repeat adds', () => {
    const cart = useCartStore()
    cart.add(book)
    cart.add(book)

    expect(cart.items).toHaveLength(1)
    expect(cart.items[0].quantity).toBe(2)
  })

  // book.stock ในตัวอย่างนี้คือ 3 — เพิ่ม 4 ครั้งแต่ต้องค้างที่ 3 ไม่ทะลุสต๊อกที่บันทึกไว้ตอนหยิบ
  it('does not exceed the book stock when adding repeatedly', () => {
    const cart = useCartStore()
    cart.add(book)
    cart.add(book)
    cart.add(book)
    cart.add(book)

    expect(cart.items[0].quantity).toBe(3)
  })

  it('ignores adding an out-of-stock book', () => {
    const cart = useCartStore()
    cart.add({ ...book, stock: 0 })

    expect(cart.items).toHaveLength(0)
  })

  it('setQuantity clamps between 1 and stock', () => {
    const cart = useCartStore()
    cart.add(book)

    cart.setQuantity(book.id, 0)
    expect(cart.items[0].quantity).toBe(1)

    cart.setQuantity(book.id, 99)
    expect(cart.items[0].quantity).toBe(3)
  })

  it('removes an item and clears the cart', () => {
    const cart = useCartStore()
    cart.add(book)
    cart.remove(book.id)
    expect(cart.items).toHaveLength(0)

    cart.add(book)
    cart.clear()
    expect(cart.items).toHaveLength(0)
  })

  it('computes totalItems and totalPrice', () => {
    const cart = useCartStore()
    cart.add(book)
    cart.setQuantity(book.id, 2)
    cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })

    expect(cart.totalItems).toBe(3)
    expect(cart.totalPrice).toBe(2 * 100 + 1 * 50)
  })

  // ตรวจว่า checkout() ส่งแค่ bookId+quantity ไปให้ createOrder (ไม่ส่ง title/price ที่ cache ไว้ใน
  // ตะกร้า) และล้างตะกร้าอัตโนมัติหลังสำเร็จ — ตรงกับที่อธิบายไว้ในคอมเมนต์ของ stores/cart.ts
  it('checkout submits cart items to createOrder and clears the cart', async () => {
    const order: OrderModel = {
      id: 'order-1',
      customerId: 'customer-1',
      status: 'pending',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
    vi.mocked(createOrder).mockResolvedValue(order)

    const cart = useCartStore()
    cart.add(book)
    cart.setQuantity(book.id, 2)

    const result = await cart.checkout()

    expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: book.id, quantity: 2 }] })
    expect(result).toEqual(order)
    expect(cart.items).toHaveLength(0)
  })

  // checkout ผูกกับ "ฉบับ" ของตะกร้าที่ตรวจแล้ว และตอน POST สำเร็จต้องเอาออกเฉพาะที่ส่งไปจริงของเจ้าของเดิม
  describe('checkout revision and ownership', () => {
    const order = { id: 'order-1' } as OrderModel
    function deferred<T> () {
      let resolve!: (value: T) => void
      let reject!: (reason: Error) => void
      const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
      return { promise, resolve, reject }
    }

    it('currentRevision changes on every edit but not on validation or re-claiming as the same owner', async () => {
      vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 100, stock: 3 }))
      const cart = useCartStore()
      let last = cart.currentRevision()
      const changed = () => {
        const now = cart.currentRevision()
        const result = now !== last
        last = now
        return result
      }

      cart.claim('u1')
      expect(changed()).toBe(true)
      cart.add(book)
      expect(changed()).toBe(true)
      cart.setQuantity('book-1', 2)
      expect(changed()).toBe(true)
      await cart.validate()
      expect(changed()).toBe(false)
      cart.claim('u1')
      expect(changed()).toBe(false)
      cart.remove('book-1')
      expect(changed()).toBe(true)
      cart.clear()
      expect(changed()).toBe(true)
    })

    it('refuses to checkout a cart that changed since the expected revision, without calling the API', async () => {
      const cart = useCartStore()
      cart.add(book)
      const revision = cart.currentRevision()
      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })

      await expect(cart.checkout({ expectedRevision: revision })).rejects.toBeInstanceOf(CartChangedError)

      expect(createOrder).not.toHaveBeenCalled()
      expect(cart.items).toHaveLength(2)
    })

    it('checks out normally when the revision still matches', async () => {
      vi.mocked(createOrder).mockResolvedValue(order)
      const cart = useCartStore()
      cart.add(book)

      await cart.checkout({ expectedRevision: cart.currentRevision() })

      expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'book-1', quantity: 1 }] })
      expect(cart.items).toEqual([])
    })

    it('a late order response does not clear the cart of the user who took over', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.claim('A')
      cart.add(book)
      const checkout = cart.checkout()

      cart.clear()
      cart.claim('B')
      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
      posting.resolve(order)
      await checkout

      expect(cart.ownerId).toBe('B')
      expect(cart.items.map(item => item.bookId)).toEqual(['book-2'])
    })

    it('removes only the items that were sent, keeping ones added while the order was in flight', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      const checkout = cart.checkout()

      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
      posting.resolve(order)
      await checkout

      expect(cart.items.map(item => item.bookId)).toEqual(['book-2'])
    })

    // S1: เพิ่มจำนวนของหนังสือเล่มเดิมระหว่าง POST — ส่งไป 1 แต่ตะกร้าเป็น 2 ต้องเหลือ 1 ที่ยังไม่ได้สั่ง ไม่หายเงียบ
    it('keeps the quantity added to the same book while the order was in flight', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      const checkout = cart.checkout()

      cart.add(book)
      posting.resolve(order)
      await checkout

      expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'book-1', quantity: 1 }] })
      expect(cart.items.map(item => ({ bookId: item.bookId, quantity: item.quantity }))).toEqual([{ bookId: 'book-1', quantity: 1 }])
    })

    it('keeps the extra quantity when setQuantity raised it while the order was in flight', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      cart.setQuantity('book-1', 2)
      const checkout = cart.checkout()

      cart.setQuantity('book-1', 3)
      posting.resolve(order)
      await checkout

      expect(createOrder).toHaveBeenCalledWith({ items: [{ bookId: 'book-1', quantity: 2 }] })
      expect(cart.items.map(item => item.quantity)).toEqual([1])
    })

    it('removes the item when the quantity was lowered during the order, since everything left was ordered', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      cart.setQuantity('book-1', 3)
      const checkout = cart.checkout()

      cart.setQuantity('book-1', 1)
      posting.resolve(order)
      await checkout

      expect(cart.items).toEqual([])
    })

    it('does not touch an item removed during the order, nor one removed and re-added', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
      const checkout = cart.checkout()

      cart.remove('book-1') // ลบทิ้งระหว่างรอ: ไม่ถูกคืนชีพ
      cart.remove('book-2')
      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 }) // ลบแล้วใส่ใหม่: เป็นของที่ผู้ใช้ตั้งใจใส่หลังส่ง
      posting.resolve(order)
      await checkout

      expect(cart.items.map(item => ({ bookId: item.bookId, quantity: item.quantity }))).toEqual([{ bookId: 'book-2', quantity: 1 }])
    })

    it('only reduces the edited item and removes the untouched ones', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
      const checkout = cart.checkout()

      cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
      posting.resolve(order)
      await checkout

      expect(cart.items.map(item => ({ bookId: item.bookId, quantity: item.quantity }))).toEqual([{ bookId: 'book-2', quantity: 1 }])
    })

    it('keeps the cart untouched when the order fails after the quantity was raised', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.add(book)
      const checkout = cart.checkout()

      cart.add(book)
      const rejected = expect(checkout).rejects.toThrow('insufficient stock')
      posting.reject(new Error('insufficient stock'))
      await rejected

      expect(cart.items.map(item => item.quantity)).toEqual([2])
    })

    it('does not reduce the new owner\'s item of the same book when the old order resolves late', async () => {
      const posting = deferred<OrderModel>()
      vi.mocked(createOrder).mockReturnValue(posting.promise)
      const cart = useCartStore()
      cart.claim('A')
      cart.add(book)
      const checkout = cart.checkout()

      cart.claim('B')
      cart.add(book)
      cart.add(book)
      posting.resolve(order)
      await checkout

      expect(cart.ownerId).toBe('B')
      expect(cart.items.map(item => item.quantity)).toEqual([2])
    })

    it('keeps the cart when the order fails', async () => {
      vi.mocked(createOrder).mockRejectedValue(new Error('insufficient stock'))
      const cart = useCartStore()
      cart.add(book)

      await expect(cart.checkout()).rejects.toThrow('insufficient stock')

      expect(cart.items).toHaveLength(1)
    })
  })

  // ตะกร้าผูกกับเจ้าของ — คนใหม่ login แล้วตะกร้าที่ค้างจากคนก่อนต้องหายไป แต่คนเดิมกลับมาต้องยังอยู่
  describe('claim', () => {
    it('keeps the cart for the same owner', () => {
      const cart = useCartStore()
      cart.claim('u1')
      cart.add(book)

      cart.claim('u1')

      expect(cart.items).toHaveLength(1)
    })

    it('clears the cart when a different user claims it', () => {
      const cart = useCartStore()
      cart.claim('u1')
      cart.add(book)

      cart.claim('u2')

      expect(cart.items).toEqual([])
      expect(cart.ownerId).toBe('u2')
    })

    it('clears a legacy cart that has no recorded owner', () => {
      const cart = useCartStore()
      cart.add(book)

      cart.claim('u1')

      expect(cart.items).toEqual([])
    })
  })

  // validate() เทียบ snapshot ในตะกร้ากับหนังสือจริงจาก backend
  describe('validate', () => {
    const notFound = () => new AxiosError('nf', 'ERR_BAD_REQUEST', undefined, undefined, { status: 404 } as never)

    it('returns no changes and leaves the cart alone when everything matches', async () => {
      vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 100, stock: 3 }))
      const cart = useCartStore()
      cart.add(book)

      expect(await cart.validate()).toEqual([])
      expect(cart.items[0]).toMatchObject({ price: 100, stock: 3, quantity: 1 })
    })

    it('updates the price and reports it', async () => {
      vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 150, stock: 3 }))
      const cart = useCartStore()
      cart.add(book)

      expect(await cart.validate()).toEqual([{ bookId: 'book-1', title: 'Some Title', type: 'price' }])
      expect(cart.items[0].price).toBe(150)
      expect(cart.totalPrice).toBe(150)
    })

    it('lowers the quantity to the new stock', async () => {
      vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 100, stock: 2 }))
      const cart = useCartStore()
      cart.add(book)
      cart.setQuantity(book.id, 3)

      expect(await cart.validate()).toEqual([{ bookId: 'book-1', title: 'Some Title', type: 'stock' }])
      expect(cart.items[0]).toMatchObject({ quantity: 2, stock: 2 })
    })

    it('removes books that are out of stock or deleted (404)', async () => {
      vi.mocked(getBook).mockImplementation(async (id) => {
        if (id === 'gone') throw notFound()
        return makeBook({ id, title: 'Sold out', price: 10, stock: 0 })
      })
      const cart = useCartStore()
      cart.add({ id: 'gone', title: 'Gone', price: 10, stock: 5 })
      cart.add({ id: 'soldout', title: 'Sold out', price: 10, stock: 5 })

      const changes = await cart.validate()

      expect(changes.map(c => c.type)).toEqual(['removed', 'removed'])
      expect(cart.items).toEqual([])
    })

    it('ignores books it cannot check (non-404 errors) instead of dropping them', async () => {
      vi.mocked(getBook).mockRejectedValue(new Error('network down'))
      const cart = useCartStore()
      cart.add(book)

      expect(await cart.validate()).toEqual([])
      expect(cart.items).toHaveLength(1)
    })

    // F3: stock/title เปลี่ยนอย่างเดียว (ไม่มี warning) ก็ต้อง sync ลงตะกร้า ไม่งั้นปุ่ม + ค้าง disabled
    describe('metadata sync without a warning', () => {
      it('syncs a restocked book so the quantity can be raised', async () => {
        vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 100, stock: 5 }))
        const cart = useCartStore()
        cart.add({ ...book, stock: 1 })

        expect(await cart.validate()).toEqual([])
        expect(cart.items[0].stock).toBe(5)
        cart.setQuantity('book-1', 3)
        expect(cart.items[0].quantity).toBe(3)
      })

      it('syncs a stock decrease that does not force the quantity down', async () => {
        vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'Some Title', price: 100, stock: 2 }))
        const cart = useCartStore()
        cart.add({ ...book, stock: 5 })

        expect(await cart.validate()).toEqual([])
        expect(cart.items[0]).toMatchObject({ stock: 2, quantity: 1 })
      })

      it('syncs a title-only change silently', async () => {
        vi.mocked(getBook).mockResolvedValue(makeBook({ id: 'book-1', title: 'New Title', price: 100, stock: 3 }))
        const cart = useCartStore()
        cart.add(book)

        expect(await cart.validate()).toEqual([])
        expect(cart.items[0].title).toBe('New Title')
      })
    })

    // F2: ระหว่างรอ response ตะกร้าเปลี่ยนได้ — ผลเก่าต้องไม่ทับ/คืนชีพรายการของตะกร้าที่ใหม่กว่า
    describe('stale results while the request is in flight', () => {
      function deferred<T> () {
        let resolve!: (value: T) => void
        const promise = new Promise<T>((res) => { resolve = res })
        return { promise, resolve }
      }
      const priceChanged = () => makeBook({ id: 'book-1', title: 'Some Title', price: 150, stock: 10 })

      it('does not overwrite the new owner\'s item that shares a bookId', async () => {
        const pending = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValue(pending.promise)
        const cart = useCartStore()
        cart.claim('A')
        cart.add({ ...book, stock: 10 })
        const validation = cart.validate()

        cart.clear()
        cart.claim('B')
        cart.add({ ...book, stock: 10 })
        cart.setQuantity('book-1', 4)
        pending.resolve(priceChanged())
        await validation

        expect(cart.ownerId).toBe('B')
        expect(cart.items).toHaveLength(1)
        expect(cart.items[0]).toMatchObject({ price: 100, quantity: 4 })
      })

      it('does not restore an item that was removed and re-added while waiting', async () => {
        const pending = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValue(pending.promise)
        const cart = useCartStore()
        cart.add({ ...book, stock: 10 })
        const validation = cart.validate()

        cart.remove('book-1')
        cart.add({ ...book, stock: 10 })
        cart.setQuantity('book-1', 2)
        pending.resolve(priceChanged())
        const changes = await validation

        expect(changes).toEqual([])
        expect(cart.items[0]).toMatchObject({ price: 100, quantity: 2 })
      })

      it('keeps a quantity change made while waiting', async () => {
        const pending = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValue(pending.promise)
        const cart = useCartStore()
        cart.add({ ...book, stock: 10 })
        const validation = cart.validate()

        cart.setQuantity('book-1', 5)
        pending.resolve(priceChanged())
        await validation

        expect(cart.items[0]).toMatchObject({ price: 150, quantity: 5 })
      })

      it('does not bring back items after the cart was cleared while waiting', async () => {
        const pending = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValue(pending.promise)
        const cart = useCartStore()
        cart.add({ ...book, stock: 10 })
        const validation = cart.validate()

        cart.clear()
        pending.resolve(priceChanged())

        expect(await validation).toEqual([])
        expect(cart.items).toEqual([])
      })

      it('does not report or remove an item the user already removed', async () => {
        const pending = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValue(pending.promise)
        const cart = useCartStore()
        cart.add({ ...book, stock: 10 })
        cart.add({ id: 'book-2', title: 'Other', price: 50, stock: 5 })
        const validation = cart.validate()

        cart.remove('book-1')
        pending.resolve(makeBook({ id: 'x', title: 'Gone', price: 1, stock: 0 }))

        // ทั้งสองรายการเจอ "out of stock" แต่ book-1 ถูกผู้ใช้ลบไปแล้ว จึงรายงานแค่ book-2
        expect((await validation).map(change => change.bookId)).toEqual(['book-2'])
        expect(cart.items).toEqual([])
      })

      it('drops the result of a validation that a newer one overtook', async () => {
        const first = deferred<ReturnType<typeof makeBook>>()
        const second = deferred<ReturnType<typeof makeBook>>()
        vi.mocked(getBook).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
        const cart = useCartStore()
        cart.add({ ...book, stock: 10 })

        const older = cart.validate()
        const newer = cart.validate()
        second.resolve(makeBook({ id: 'book-1', title: 'Some Title', price: 200, stock: 10 }))
        const newerChanges = await newer
        // response ของรอบเก่าตอบกลับทีหลัง (สลับลำดับ) ด้วยราคาที่เก่ากว่า — ต้องไม่ทับรอบใหม่
        first.resolve(makeBook({ id: 'book-1', title: 'Some Title', price: 150, stock: 10 }))
        const olderChanges = await older

        expect(newerChanges).toEqual([{ bookId: 'book-1', title: 'Some Title', type: 'price' }])
        expect(olderChanges).toEqual([])
        expect(cart.items[0].price).toBe(200)
      })
    })
  })
})
