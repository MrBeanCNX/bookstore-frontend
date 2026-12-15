import type { BookDto, BookModel } from './books.types'

// จุดเดียวที่แปลง price จาก string (wire format ที่ backend ส่งมา) เป็น number จริง — เรียกจาก
// ทุกฟังก์ชันใน books.api.ts ที่ได้ BookDto กลับมา (getBooks/getBook/createBook/updateBook/deleteBook)
// เพื่อไม่ให้มีจุดไหนในแอปต้องมานั่ง Number(book.price) เองซ้ำๆ
export function toBookModel (dto: BookDto): BookModel {
  return { ...dto, price: Number(dto.price) }
}
