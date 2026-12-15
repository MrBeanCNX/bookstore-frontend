// ชั้นเรียก API ของโดเมน authors — pattern เดียวกับ books.api.ts เป๊ะ (getXs/getX/createX/updateX/
// deleteX ผ่าน handleCall ทั้งหมด) ต่างแค่ไม่มีการ map DTO -> Model เพราะไม่มีอะไรต้องแปลง
// (ดูเหตุผลใน authors.types.ts)
import { http } from '@/api/client'
import { handleCall } from '@/api/handler'
import type { PaginatedData } from '@/api/types'
import type { AuthorQuery, AuthorCreate, AuthorUpdate, Author } from './authors.types'

// ดึงรายชื่อผู้แต่งแบบแบ่งหน้า รองรับค้นหา — endpoint นี้ทุกคนที่ login แล้วเรียกได้ (ใช้ตอน
// BookFormDialog.vue ค้นหาผู้แต่งด้วยเช่นกัน ไม่ได้ใช้แค่ในหน้า AuthorsPage.vue)
export function getAuthors (params?: AuthorQuery, opts?: { signal?: AbortSignal }): Promise<PaginatedData<Author>> {
  return handleCall('getAuthors', async () => {
    const { data } = await http.get<PaginatedData<Author>>('/v1/authors', { params, signal: opts?.signal })
    return data
  })
}

// ดึงผู้แต่งคนเดียวตาม id — ใช้ทั้งหน้า detail ของ author เอง และตอน BookDetailPage.vue resolve
// ชื่อผู้แต่งจาก authorId ของหนังสือ
export function getAuthor (id: string, opts?: { signal?: AbortSignal }): Promise<Author> {
  return handleCall('getAuthor', async () => {
    const { data } = await http.get<Author>(`/v1/authors/${id}`, { signal: opts?.signal })
    return data
  })
}

// สร้างผู้แต่งใหม่ — ต้องสิทธิ์แอดมิน
export function createAuthor (payload: AuthorCreate, opts?: { signal?: AbortSignal }): Promise<Author> {
  return handleCall('createAuthor', async () => {
    const { data } = await http.post<Author>('/v1/authors', payload, { signal: opts?.signal })
    return data
  })
}

// แก้ไขผู้แต่ง — ต้องสิทธิ์แอดมิน
export function updateAuthor (id: string, payload: AuthorUpdate, opts?: { signal?: AbortSignal }): Promise<Author> {
  return handleCall('updateAuthor', async () => {
    const { data } = await http.patch<Author>(`/v1/authors/${id}`, payload, { signal: opts?.signal })
    return data
  })
}

// ลบผู้แต่ง — ต้องสิทธิ์แอดมิน (หมายเหตุ: ฝั่ง backend ไม่ได้เช็คว่ามีหนังสือเล่มไหนอ้างอิงผู้แต่ง
// คนนี้อยู่ไหมก่อนลบ — ถ้าลบผู้แต่งที่ยังมีหนังสืออ้างถึงอยู่ อาจทำให้ authorId ของหนังสือนั้นชี้ไป
// ยังผู้แต่งที่ไม่มีอยู่แล้ว)
export function deleteAuthor (id: string, opts?: { signal?: AbortSignal }): Promise<Author> {
  return handleCall('deleteAuthor', async () => {
    const { data } = await http.delete<Author>(`/v1/authors/${id}`, { signal: opts?.signal })
    return data
  })
}
