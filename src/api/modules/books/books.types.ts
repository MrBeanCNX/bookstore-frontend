// นี่คือไฟล์ types.ts แบบ "มี transform จริง" (ต่างจาก authors.types.ts ที่ไม่ต้องแปลงอะไร) —
// ดู BookModel ด้านล่างว่าทำไมต้องมีทั้ง BookDto และ BookModel แยกกัน
import type { components } from '@/api/generated/schema'

// query param ของ GET /v1/books (page, limit, search, orderBy, order)
export type BookQuery = components['schemas']['book.query']
export type BookParams = components['schemas']['book.params']
// payload ตอนสร้าง/แก้ไขหนังสือ — authorId เป็น uuid อ้างถึงผู้แต่ง (foreign key) ไม่ใช่ชื่อผู้แต่ง
// ตรงๆ ดังนั้น response ของหนังสือก็จะไม่มีชื่อผู้แต่งติดมาด้วย (ต้องเรียก getAuthor แยกถ้าจะโชว์ชื่อ)
export type BookCreate = components['schemas']['book.create']
export type BookUpdate = components['schemas']['book.update']

// รูปดิบตรงจาก backend — price เป็น string เพราะ backend เก็บเป็น Postgres numeric/Decimal
// (ป้องกัน floating-point error ของราคาเงิน) ส่งเป็น JSON ออกมาเป็น string เสมอ
export type BookDto = components['schemas']['book.response']['data']

// รูปที่ใช้จริงในแอป — แปลง price จาก string เป็น number แล้ว (ผ่าน books.mapper.ts) เพื่อให้เอาไป
// คำนวณ (price * quantity ใน order, เทียบค่าใน form validation ฯลฯ) ได้ตรงๆ โดยไม่ต้อง Number()
// ทุกจุดที่ใช้งาน — โค้ดในแอป (composable, page, component) ทุกที่ควรใช้ BookModel ไม่ใช่ BookDto
export type BookModel = Omit<BookDto, 'price'> & { price: number }
