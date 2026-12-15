// เทสต์ pure function ตรงๆ ไม่ต้อง mock อะไรเลย (ไม่มี side effect ให้ mock) — เทสต์กลุ่ม
// mapper แบบนี้เขียนง่ายที่สุดในบรรดา spec ทั้งหมดของโปรเจกต์ เพราะ input -> output ตรงไปตรงมา
import { describe, it, expect } from 'vitest'
import { toBookModel } from '../books.mapper'
import type { BookDto } from '../books.types'

describe('toBookModel', () => {
  // เคสสำคัญที่สุดของ mapper นี้: ยืนยันว่า price ที่มาเป็น string จาก backend (numeric column)
  // ถูกแปลงเป็น number จริงๆ (ไม่ใช่แค่ค่าตรงกัน แต่ typeof ต้องเป็น 'number' ด้วย เพราะถ้ายังเป็น
  // string อยู่ การเอาไปคูณ/บวกในหน้าอื่น เช่น cart total จะได้ผลลัพธ์ผิดแบบ "100" + "50" = "10050")
  it('coerces the wire string price into a number', () => {
    const dto: BookDto = {
      id: 'book-1',
      title: 'Some Title',
      price: '199.50',
      stock: 5,
      image: null,
      detail: null,
      authorId: 'author-1',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }

    const model = toBookModel(dto)

    expect(model.price).toBe(199.5)
    expect(typeof model.price).toBe('number')
    expect(model).toMatchObject({ id: 'book-1', title: 'Some Title', stock: 5, authorId: 'author-1' })
  })
})
