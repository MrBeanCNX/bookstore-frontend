// ชั้นเรียก API ของโดเมน customers — pattern เดียวกับ books/authors แต่ทุก endpoint ในนี้ backend
// บังคับสิทธิ์แอดมินหมดทุกตัว (รวมถึง getCustomers/getCustomer ซึ่งต่างจาก books/authors ที่ endpoint
// อ่านอย่างเดียวเปิดให้ทุกคนที่ login แล้ว) ฝั่งแอปเลยต้อง gate ทั้ง route (/customers, meta:
// requiresAdmin) และซ่อนลิงก์ sidebar ให้ non-admin ไปด้วย ไม่ใช่แค่ปุ่มมูฟเมนต์เฉยๆ แบบ books/authors
import { http } from '@/api/client'
import { handleCall } from '@/api/handler'
import type { PaginatedData } from '@/api/types'
import type { CustomerQuery, CustomerCreate, CustomerUpdate, Customer } from './customers.types'

// รายชื่อลูกค้าทั้งหมด (แอดมินเท่านั้น) — คู่กับ /auth/me ที่ให้ลูกค้าทั่วไปดูข้อมูลตัวเองได้
export function getCustomers (params?: CustomerQuery, opts?: { signal?: AbortSignal }): Promise<PaginatedData<Customer>> {
  return handleCall('getCustomers', async () => {
    const { data } = await http.get<PaginatedData<Customer>>('/v1/customers', { params, signal: opts?.signal })
    return data
  })
}

export function getCustomer (id: string, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('getCustomer', async () => {
    const { data } = await http.get<Customer>(`/v1/customers/${id}`, { signal: opts?.signal })
    return data
  })
}

// สร้างลูกค้าใหม่โดยแอดมิน — ต่างจาก auth.api.ts register() ตรงที่กำหนด role ได้เอง (สร้างแอดมิน
// คนใหม่ผ่านทางนี้ก็ได้ ไม่ต้องพึ่ง seed script ฝั่ง backend เสมอไป)
export function createCustomer (payload: CustomerCreate, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('createCustomer', async () => {
    const { data } = await http.post<Customer>('/v1/customers', payload, { signal: opts?.signal })
    return data
  })
}

// แก้ไขลูกค้า — ส่งได้แค่ name/phoneNumber ตาม CustomerUpdate (จะส่ง email/password/role ไปด้วย
// ก็ไม่มีผล เพราะ type ไม่อนุญาตให้ส่ง compiler จะกันไว้ตั้งแต่ตอน build)
export function updateCustomer (id: string, payload: CustomerUpdate, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('updateCustomer', async () => {
    const { data } = await http.patch<Customer>(`/v1/customers/${id}`, payload, { signal: opts?.signal })
    return data
  })
}

export function deleteCustomer (id: string, opts?: { signal?: AbortSignal }): Promise<Customer> {
  return handleCall('deleteCustomer', async () => {
    const { data } = await http.delete<Customer>(`/v1/customers/${id}`, { signal: opts?.signal })
    return data
  })
}
