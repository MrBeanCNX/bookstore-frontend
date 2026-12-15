// ชั้นเรียก API ของโดเมน books — โครงสร้างนี้ (import http+handleCall, ห่อทุกฟังก์ชันด้วย handleCall,
// map DTO -> Model ก่อน return) คือ "แม่แบบ" ที่ authors/customers/orders api.ts เลียนแบบตามเป๊ะ
// อ่านไฟล์นี้ไฟล์เดียวจะเข้าใจ pattern ของทั้ง 4 โมดูลเลย
import { http } from '@/api/client'
import { handleCall } from '@/api/handler'
import type { PaginatedData } from '@/api/types'
import { toBookModel } from './books.mapper'
import type { BookQuery, BookCreate, BookUpdate, BookDto, BookModel } from './books.types'

// ดึงรายการหนังสือแบบแบ่งหน้า รองรับค้นหา (search) และ sort (orderBy/order) — params ทั้งหมดถูกส่ง
// เป็น query string (ผ่าน paramsSerializer ใน client.ts) ค่า undefined ใน params จะไม่ถูกส่งไปเลย
// แปลง items ทุกตัวด้วย toBookModel ก่อนคืนกลับ (price string -> number)
export function getBooks (params?: BookQuery, opts?: { signal?: AbortSignal }): Promise<PaginatedData<BookModel>> {
  return handleCall('getBooks', async () => {
    const { data } = await http.get<PaginatedData<BookDto>>('/v1/books', { params, signal: opts?.signal })
    return { items: data.items.map(toBookModel), pagination: data.pagination }
  })
}

// ดึงหนังสือเล่มเดียวตาม id — endpoint นี้เข้าถึงได้ทุกคนที่ login แล้ว (ไม่ต้องเป็นแอดมิน) ใช้ทั้ง
// ตอนโชว์หน้า detail และตอน BookFormDialog ต้อง prefill ข้อมูลตอนแก้ไข
export function getBook (id: string, opts?: { signal?: AbortSignal }): Promise<BookModel> {
  return handleCall('getBook', async () => {
    const { data } = await http.get<BookDto>(`/v1/books/${id}`, { signal: opts?.signal })
    return toBookModel(data)
  })
}

// สร้างหนังสือใหม่ — backend บังคับสิทธิ์แอดมินเท่านั้น (requireAdmin) ถ้าเรียกด้วย token ของ
// customer ธรรมดาจะโดน 403 กลับมา (ฝั่ง frontend แค่ซ่อนปุ่มเฉยๆ ไม่ใช่ตัวบังคับสิทธิ์จริง)
export function createBook (payload: BookCreate, opts?: { signal?: AbortSignal }): Promise<BookModel> {
  return handleCall('createBook', async () => {
    const { data } = await http.post<BookDto>('/v1/books', payload, { signal: opts?.signal })
    return toBookModel(data)
  })
}

// แก้ไขหนังสือ (partial update — ส่งเฉพาะ field ที่เปลี่ยนก็ได้ ดู BookUpdate ที่ทุก field optional)
// ต้องสิทธิ์แอดมินเหมือนกับ createBook
export function updateBook (id: string, payload: BookUpdate, opts?: { signal?: AbortSignal }): Promise<BookModel> {
  return handleCall('updateBook', async () => {
    const { data } = await http.patch<BookDto>(`/v1/books/${id}`, payload, { signal: opts?.signal })
    return toBookModel(data)
  })
}

// ลบหนังสือ — คืนค่าหนังสือที่เพิ่งถูกลบกลับมาด้วย (บาง use case อยากรู้ว่าลบตัวไหนไปเพื่อโชว์
// ข้อความยืนยัน) ต้องสิทธิ์แอดมิน
export function deleteBook (id: string, opts?: { signal?: AbortSignal }): Promise<BookModel> {
  return handleCall('deleteBook', async () => {
    const { data } = await http.delete<BookDto>(`/v1/books/${id}`, { signal: opts?.signal })
    return toBookModel(data)
  })
}
