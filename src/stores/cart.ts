// Store ตะกร้าสินค้าสำหรับ flow สั่งซื้อหนังสือ (OrderCreatePage.vue) — ต่างจาก useOrders/useBooks
// ตรงที่นี่เป็น Pinia store (state ใช้ร่วมกันได้ข้าม component) ไม่ใช่ composable (state แยกกันทุกจุด
// เรียก) เพราะตะกร้าต้องเป็น state เดียวกันไม่ว่าจะเปิดจากหน้าไหน และต้องรอดข้าม page refresh ได้
import { isAxiosError } from 'axios'
import { toRaw } from 'vue'
import { getBook } from '@/api/modules/books/books.api'
import { createOrder } from '@/api/modules/orders/orders.api'

// เก็บ snapshot ของหนังสือ ณ ตอนที่หยิบใส่ตะกร้า (title/price/stock) แยกจาก BookModel ตรงๆ — ตะกร้าไม่
// อัปเดตตามราคา/สต๊อกแบบ real-time แต่ validate() จะเทียบกับ backend ตอนเปิดหน้าสั่งซื้อและก่อน checkout
// แล้วแจ้งผู้ใช้ถ้ามีอะไรเปลี่ยน (ราคาที่จ่ายจริง backend เป็นคนคำนวณเสมอ ไม่ใช่ราคาใน snapshot นี้)
export interface CartItem {
  bookId:   string
  title:    string
  price:    number
  stock:    number
  quantity: number
}

// ผลต่างที่ validate() เจอระหว่าง snapshot ในตะกร้ากับข้อมูลจริงของหนังสือ ณ ตอนนี้ — removed = หนังสือ
// ถูกลบ/หมดสต๊อก (ถูกเอาออกจากตะกร้าแล้ว), price = ราคาเปลี่ยน, stock = สต๊อกลดลงจนต้องลดจำนวน
export interface CartChange {
  bookId: string
  title:  string
  type:   'removed' | 'price' | 'stock'
}

// checkout() โยนเมื่อตะกร้าไม่ตรงกับฉบับที่หน้าตรวจไว้ (ถูกแก้/ล้าง/เปลี่ยนเจ้าของระหว่างรอ) — ไม่ใช่ error จาก backend
export class CartChangedError extends Error {
  constructor () {
    super('The cart changed while it was being checked')
    this.name = 'CartChangedError'
  }
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  // userId ของเจ้าของตะกร้านี้ (persist คู่กับ items) — ใช้ตรวจตอน login ว่าตะกร้าที่ค้างใน localStorage
  // เป็นของคนเดิมหรือไม่ (ปิด browser โดยไม่ logout แล้วคนอื่น login ต่อ จะไม่เห็นตะกร้าของคนก่อน)
  const ownerId = shallowRef<string | null>(null)
  // เลขรอบของ validate() ล่าสุด — ใช้ทิ้งผลของรอบที่ถูกรอบใหม่แซงหน้า (ไม่ใช่ state ของ UI จึงไม่ reactive/persist)
  let validationRun = 0
  // "เลขฉบับ" ของตะกร้า — เพิ่มทุกครั้งที่เนื้อหาตะกร้าถูกแก้ (add, setQuantity, remove, clear, เปลี่ยนเจ้าของ,
  // หลัง checkout สำเร็จ) ไม่ใช่ state ของ UI จึงไม่ reactive/persist ใช้ผูก checkout กับตะกร้าที่ "ตรวจแล้ว"
  // (ดู checkout) — validate() ที่แค่ sync ข้อมูลหนังสือไม่นับ เพราะ payload ของ checkout มีแค่ bookId+quantity
  let revision = 0

  const totalItems = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
  const totalPrice = computed(() => items.value.reduce((sum, item) => sum + item.price * item.quantity, 0))

  // หยิบหนังสือใส่ตะกร้า — ถ้ามีอยู่แล้วให้ +1 จำนวน (ไม่ใช่เพิ่มรายการซ้ำ) ถ้าหนังสือหมดสต๊อก
  // (stock <= 0) ไม่ทำอะไรเลย (ฝั่ง UI ก็ disable ปุ่มไว้อยู่แล้ว แต่เช็คซ้ำในนี้กันเรียกตรงๆ)
  // จำนวนจะไม่มีวันเกิน stock ของหนังสือ ณ ตอนหยิบ (Math.min กับ book.stock)
  function add (book: { id: string, title: string, price: number, stock: number }) {
    if (book.stock <= 0) return
    const existing = items.value.find(item => item.bookId === book.id)
    if (existing) {
      existing.quantity = Math.min(existing.quantity + 1, book.stock)
    } else {
      items.value.push({ bookId: book.id, title: book.title, price: book.price, stock: book.stock, quantity: 1 })
    }
    revision++
  }

  // ตั้งจำนวนของรายการในตะกร้าตรงๆ (ใช้กับปุ่ม +/- ในหน้าตะกร้า) — clamp ไว้ระหว่าง 1 ถึง stock
  // เสมอ กดลบจนต่ำกว่า 1 ไม่ได้ (ต้องกดปุ่มลบรายการทิ้งแทน) และเพิ่มเกิน stock ที่บันทึกไว้ไม่ได้
  function setQuantity (bookId: string, quantity: number) {
    const item = items.value.find(item => item.bookId === bookId)
    if (!item) return
    item.quantity = Math.max(1, Math.min(quantity, item.stock))
    revision++
  }

  // ลบรายการทิ้งจากตะกร้าทั้งอัน (ไม่ใช่ลดจำนวน)
  function remove (bookId: string) {
    items.value = items.value.filter(item => item.bookId !== bookId)
    revision++
  }

  // ผูกตะกร้ากับผู้ใช้ที่ login อยู่ — ถ้าเจ้าของเดิมไม่ใช่คนนี้ (หรือเป็นตะกร้ารุ่นเก่าที่ไม่เคยบันทึก
  // เจ้าของ) ให้ล้างทิ้งก่อนแล้วค่อยเป็นของคนนี้ ถ้าเป็นคนเดิมไม่แตะต้องรายการในตะกร้า
  function claim (userId: string) {
    if (ownerId.value !== userId) {
      items.value = []
      revision++
    }
    ownerId.value = userId
  }

  // ตรวจตะกร้ากับข้อมูลหนังสือจริงจาก backend (snapshot ราคา/สต๊อกอาจเก่าข้ามวัน) แล้วอัปเดตตะกร้าให้ตรง:
  // หนังสือหาย (404) หรือสต๊อกเป็น 0 -> เอาออก, สต๊อกลดต่ำกว่าจำนวนที่ใส่ไว้ -> ลดจำนวน, ราคาเปลี่ยน ->
  // อัปเดตราคา คืนรายการที่เปลี่ยนเพื่อให้หน้าเตือนผู้ใช้ — error อื่นที่ไม่ใช่ 404 (เช่น network)
  // ข้ามรายการนั้นไปเฉยๆ ไม่ถือว่าเปลี่ยน เพราะ backend ยังเป็นด่านตรวจสุดท้ายตอน checkout อยู่แล้ว
  //
  // ระหว่างรอ response ตะกร้าอาจเปลี่ยนได้ (กด +/-, ลบ, logout แล้วคนอื่น login) จึงผูกผลกับ "ตัวรายการ"
  // (identity ของ object ผ่าน toRaw) ไม่ใช่ bookId: รายการที่ถูกลบ/ล้าง/เปลี่ยนเจ้าของไปแล้วจะไม่มีตัวตน
  // ตรงกับ snapshot ผลเก่าจึงไม่ถูกคืนชีพหรือไปทับรายการใหม่ที่มี bookId เดียวกัน ส่วนรายการที่ยังอยู่จะ
  // เทียบ/อัปเดตกับค่าปัจจุบัน (เช่น quantity ที่ผู้ใช้เพิ่งกด) ไม่ใช่ค่าใน snapshot — และ validate ที่ถูก
  // validate ใหม่แซงหน้า (ตอบกลับช้ากว่า) จะถูกทิ้ง เพื่อไม่ให้ข้อมูลเก่าทับข้อมูลที่ใหม่กว่า
  async function validate (opts?: { signal?: AbortSignal }): Promise<CartChange[]> {
    const run = ++validationRun
    const snapshot = items.value.map(item => toRaw(item))
    const results = await Promise.all(snapshot.map(async (item) => {
      try {
        return { item, book: await getBook(item.bookId, opts) }
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return { item, book: null }
        return { item, book: undefined }
      }
    }))
    if (run !== validationRun) return []

    const changes: CartChange[] = []
    const removed = new Set<CartItem>()
    for (const { item, book } of results) {
      const current = items.value.find(candidate => toRaw(candidate) === item)
      // รายการหายไปแล้ว หรือตรวจไม่ได้ (error ที่ไม่ใช่ 404) -> ไม่แตะ
      if (!current || book === undefined) continue

      if (book === null || book.stock <= 0) {
        changes.push({ bookId: current.bookId, title: current.title, type: 'removed' })
        removed.add(item)
        continue
      }
      const quantity = Math.min(current.quantity, book.stock)
      if (quantity !== current.quantity) {
        changes.push({ bookId: current.bookId, title: current.title, type: 'stock' })
      }
      if (book.price !== current.price) {
        changes.push({ bookId: current.bookId, title: current.title, type: 'price' })
      }
      // sync title/stock/price ล่าสุดเสมอ แม้ไม่มี warning (เช่น เติมสต๊อกอย่างเดียวต้องกดเพิ่มจำนวนได้)
      Object.assign(current, { title: book.title, price: book.price, stock: book.stock, quantity })
    }
    if (removed.size) items.value = items.value.filter(item => !removed.has(toRaw(item)))
    return changes
  }

  // ล้างตะกร้าทั้งหมด — เรียกอัตโนมัติหลัง checkout() สำเร็จ
  function clear () {
    items.value = []
    revision++
  }

  // เลขฉบับปัจจุบัน — หน้าจดไว้ตอนเริ่ม checkout แล้วส่งกลับมาให้ checkout({ expectedRevision }) ตรวจ
  function currentRevision () {
    return revision
  }

  // ยืนยันคำสั่งซื้อจริง — ส่งแค่ bookId+quantity ของแต่ละรายการไปให้ backend (ไม่ส่ง title/price
  // ที่ cache ไว้ในตะกร้า เพราะราคาจริงที่จะตัดสตางค์ backend เป็นคนคำนวณเองจากหนังสือ ณ เวลาสั่งซื้อ)
  // ถ้าสำเร็จให้เอารายการที่ "ส่งไปจริง" ออกจากตะกร้า ถ้า backend ปฏิเสธ (เช่น สต๊อกไม่พอ) จะ throw ออกไปให้
  // หน้าเรียกจัดการเอง (ตะกร้าจะไม่ถูกล้าง ผู้ใช้ยังเห็นรายการเดิมให้แก้ไขได้)
  //
  // expectedRevision = เลขฉบับที่หน้าจดไว้ "ก่อน" ตรวจตะกร้า (validate) — ถ้าตอนนี้ไม่ตรง แปลว่าตะกร้าถูกแก้/เปลี่ยน
  // เจ้าของระหว่างรอ ผลตรวจที่ได้ไม่ใช่ของตะกร้านี้ จึง throw CartChangedError ไม่ส่งรายการที่ยังไม่เคยตรวจ
  // และหลัง POST สำเร็จจะหัก "จำนวนที่ส่งไปจริง" ออกจากรายการที่ส่ง (เทียบ identity) และเฉพาะเมื่อเจ้าของตะกร้า
  // ยังเป็นคนเดิม — ถ้าระหว่างรอ response มีการ logout/login เป็นคนอื่นและใส่ของใหม่ ตะกร้าใหม่ต้องไม่ถูกล้าง
  //
  // ระหว่างรอ POST ผู้ใช้ยังกดเพิ่ม/ลดจำนวนได้ (UI ไม่ล็อก) จึงต้องจด quantity ที่ส่ง "เป็นค่า" ไว้ ณ ตอนส่ง
  // (item ใน sent ยังเป็น object ตัวเดียวกับในตะกร้า quantity ของมันถูกแก้ตามได้) แล้ว reconcile ตอนสำเร็จ:
  //   - ยังเหลือมากกว่าที่ส่ง (เช่น ส่ง 1 แล้วกดเพิ่มเป็น 2) -> ลดเหลือส่วนที่ยังไม่ได้สั่ง ไม่ลบทิ้งทั้งรายการ
  //   - เหลือเท่าหรือน้อยกว่าที่ส่ง (ไม่ได้แก้ หรือกดลดลง) -> เอารายการออก เพราะส่วนที่เหลือถูกสั่งไปหมดแล้ว
  //   - รายการที่ถูกลบแล้ว/ลบแล้วใส่ใหม่ (object คนละตัว) -> ไม่แตะ ผู้ใช้ตั้งใจใส่หลังส่ง
  async function checkout (opts?: { expectedRevision?: number }) {
    if (opts?.expectedRevision !== undefined && opts.expectedRevision !== revision) throw new CartChangedError()
    const owner = ownerId.value
    const sent = items.value.map(item => ({ item: toRaw(item), quantity: item.quantity }))
    const order = await createOrder({
      items: sent.map(({ item, quantity }) => ({ bookId: item.bookId, quantity }))
    })
    if (ownerId.value === owner) {
      const orderedQuantity = new Map<CartItem, number>(sent.map(({ item, quantity }) => [item, quantity]))
      items.value = items.value.filter((item) => {
        const ordered = orderedQuantity.get(toRaw(item))
        if (ordered === undefined) return true
        const remaining = item.quantity - ordered
        if (remaining <= 0) return false
        item.quantity = remaining
        return true
      })
      revision++
    }
    return order
  }

  return { items, ownerId, totalItems, totalPrice, add, remove, setQuantity, claim, validate, clear, checkout, currentRevision }
  // persist: true ใช้ pinia-plugin-persistedstate (ติดตั้งไว้ใน plugins/pinia.ts) เก็บตะกร้าลง
  // localStorage อัตโนมัติ — refresh หน้าเว็บแล้วตะกร้าไม่หาย ต่างจาก store อื่น (auth/snackbar/
  // confirmation) ที่ไม่ persist เพราะ state ชั่วคราวพวกนั้นควรรีเซ็ตทุกครั้งที่โหลดแอปใหม่
}, { persist: true })
