// Vuetify Type
// รวม type ที่มาจากค่าคงที่/union ของ Vuetify เอง (ไม่ใช่ type ของโดเมนแอป) ไว้ที่เดียว เพื่อให้
// component หลายตัว (เช่น stores/snackbar.ts, stores/confirmation.ts) ใช้ type เดียวกันแทนที่จะ
// ประกาศ union ซ้ำๆ กันเองในแต่ละไฟล์

// ตำแหน่ง anchor ของ v-snackbar/v-menu ฯลฯ — Anchor คือ union ของทุกตำแหน่งที่เป็นไปได้
// (block เดี่ยวๆ, inline เดี่ยวๆ, หรือ block+inline ผสมกันเช่น "top start")
export const block = ['top', 'bottom'] as const
export const inline = ['start', 'end', 'left', 'right'] as const
export type TBlock = typeof block[number]
export type TInline = typeof inline[number]
export type Anchor = TBlock | TInline | 'center' | 'center center' | `${TBlock} ${TInline | 'center'}` | `${TInline} ${TBlock | 'center'}`
// สไตล์ของ v-btn/v-chip/v-card ฯลฯ ("outlined", "tonal" ฯลฯ)
export type Variant = 'text' | 'flat' | 'elevated' | 'tonal' | 'outlined' | 'plain'
export type Border = boolean | 'top' | 'end' | 'bottom' | 'start'
// สีเชิงความหมาย (semantic color) ใช้กับ snackbar/alert เป็นหลัก — คนละชุดกับสี primary/secondary
export type Type = 'success' | 'info' | 'warning' | 'error'
export type TimelineDirection = 'vertical' | 'horizontal';
export type TimelineSide = 'start' | 'end' | undefined;
export type TimelineAlign = 'center' | 'start';
export type TimelineJustify = 'auto' | 'center';
export type TimelineTruncateLine = 'start' | 'end' | 'both' | undefined;
// สำหรับตารางที่ให้ backend เป็นคน sort/paginate เอง (server-side) — ยังไม่มี component ในโปรเจกต์
// ที่ใช้ 2 type นี้จริงตอนนี้ (v-data-table ที่มีอยู่ตอนนี้ล้วน sort/paginate ฝั่ง client หรือใช้
// composable ของตัวเองแทน) เตรียมไว้เผื่ออนาคตถ้าจะทำตารางแบบ server-side pagination/sort จริงจัง
export type SortItem = { key: string, order?: boolean | 'asc' | 'desc' }
export type ServerTableOptions = {
  page: number
  itemsPerPage: number
  sortBy?: SortItem[]
  search?: string
}
// ความสูง/ความหนาแน่นของ v-list, v-table ฯลฯ
export type Density = 'default' | 'comfortable' | 'compact' | null
