import type { components } from '@/api/generated/schema'

export type CustomerQuery = components['schemas']['customer.query']
export type CustomerParams = components['schemas']['customer.params']
// ตั้งใจตั้งชื่อ "adminCreate"/"adminUpdate" ตาม schema ฝั่ง backend เพราะ endpoint ทั้งหมดของ
// โมดูล customers เป็นของแอดมินล้วน (ไม่มี self-service สมัคร/แก้ไขลูกค้าคนอื่นจากฝั่งลูกค้าเอง)
// CustomerCreate มี password + role ให้กำหนดตอนสร้างได้ (ต่างจากตอนลูกค้าสมัครเองผ่าน /auth/register
// ที่ backend บังคับ role เป็น "customer" เสมอ ไม่ให้เลือก)
export type CustomerCreate = components['schemas']['customer.adminCreate']
// CustomerUpdate (adminUpdate) มีแค่ name/phoneNumber — แก้ไข email/password/role ผ่าน endpoint
// นี้ไม่ได้เลย นี่คือเหตุผลที่ CustomerFormDialog.vue ต้องมี field ไม่เหมือนกันระหว่างโหมด create/edit
export type CustomerUpdate = components['schemas']['customer.adminUpdate']

export type Customer = components['schemas']['customer.response']['data']
