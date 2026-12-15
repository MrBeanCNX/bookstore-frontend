import type { components } from '@/api/generated/schema'

// query param ของ GET /v1/authors (page, limit, search, orderBy, order) — โครงสร้างเดียวกับ
// BookQuery/OrderQuery/CustomerQuery เป๊ะ (backend ใช้ pagination contract เดียวกันทุก endpoint)
export type AuthorQuery = components['schemas']['author.query']
export type AuthorParams = components['schemas']['author.params']
export type AuthorCreate = components['schemas']['author.create']
export type AuthorUpdate = components['schemas']['author.update']

// ไม่มี AuthorDto/AuthorModel แยกกันเหมือน books.types.ts เพราะ field ของ author (name, email)
// ไม่มีตัวไหนต้องแปลงชนิดข้อมูล (ไม่มี numeric string แบบ price ของหนังสือ) type นี้เลยเป็นทั้ง
// DTO และ Model ในตัวเดียว — ใช้ pattern นี้เมื่อ backend response ตรงกับที่แอปต้องการอยู่แล้ว
export type Author = components['schemas']['author.response']['data']
