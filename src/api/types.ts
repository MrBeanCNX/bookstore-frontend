// Type ที่ใช้ร่วมกันข้ามหลาย domain module (books/authors/orders/customers/auth) — ไม่ผูกกับ
// entity ไหนโดยเฉพาะ ต่างจาก <domain>.types.ts ที่ผูกกับ entity นั้นๆ

// รูปแบบ envelope ที่ backend ห่อทุก response มาด้วยเสมอ (ก่อนถูก axios interceptor ใน client.ts
// unwrap ออกจน controller เหลือแค่ .data) — ประกาศ type นี้ไว้เผื่ออ้างอิง แต่โค้ดจริงแทบไม่ได้ import
// ใช้ตรงๆ เพราะ interceptor unwrap ให้ก่อนถึง .api.ts อยู่แล้ว
export interface ApiEnvelope<T> {
  data: T
  messageEn: string
  messageTh: string
  status: number
}

// ข้อมูล pagination ที่ backend ส่งกลับมาคู่กับทุก endpoint แบบ list (GET /v1/books, /v1/orders ฯลฯ)
// รูปแบบเดียวกันทุก domain
export interface Pagination {
  page: number
  limit: number
  totalItems: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

// รูปทรง response ของทุก endpoint แบบ list — <domain>.api.ts ทุกไฟล์ใช้ type นี้เป็น return type
// ของฟังก์ชัน getXxxs(...) (เช่น getBooks, getOrders) ให้ composable (useXxx.ts) แกะ .items กับ
// .pagination มาใช้ต่อได้แบบเดียวกันหมดทุก domain
export interface PaginatedData<T> {
  items: T[]
  pagination: Pagination
}
