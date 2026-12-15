// state ของหน้า list (page / search / status / ...) ที่ "สะท้อน" อยู่ใน URL query (?page=2&search=clean) —
// refresh แล้วไม่รีเซ็ต กด back กลับจากหน้า detail แล้วยังอยู่หน้าเดิม และแชร์ลิงก์ที่ตัวกรองเดียวกันได้
// เรียกครั้งเดียวในหน้า โดยประกาศ query แต่ละ key เป็น schema แล้วส่ง ref ที่ได้เข้า composable ของ list:
//
//   const { page, search } = useListQuery({ page: queryParam.page(), search: queryParam.search() })
//   const { books, ... } = useBooks({ page, search, onError })
//
// composable ตัวนี้ไม่รู้จักชื่อ page/search/status เลย — วนลูปทุก key ใน schema เหมือนกันหมด
// เพิ่ม query ใหม่ = เพิ่มบรรทัดประกาศ 1 บรรทัด (ถ้าไม่มี helper สำเร็จรูป เขียน QueryParam ของตัวเองได้)
//
// ref ที่คืนมาเป็น state ปกติ (อ่าน/เขียนแล้วเปลี่ยนทันที) ที่ถูกตั้งต้นจาก URL และถูกเขียนกลับลง URL
// ให้เอง ทั้งนี้ตั้งใจให้ ref เป็นเจ้าของค่า ไม่ใช่ computed บน route.query เพราะ router.replace เป็น async —
// ถ้าอ่านค่าจาก URL ตรงๆ ตอนที่ composable รีเซ็ต page เป็น 1 หลังค้นหา มันจะยิง request ด้วย page เก่าก่อน
// ค่า default ไม่ถูกเขียนลง URL เพื่อให้ลิงก์สะอาด และใช้ router.replace (ไม่ใช่ push) เพื่อไม่ให้การพิมพ์
// ค้นหาทุกครั้งกลายเป็น history entry
import { shallowRef, watch, type Ref } from 'vue'
import { useRoute, useRouter, type LocationQuery, type LocationQueryRaw } from 'vue-router'

// ตัวอธิบาย query 1 key: อ่านจาก URL อย่างไร, เขียนกลับอย่างไร, และหน่วงการเขียนลง URL ไหม
// - parse: ต้องรับ undefined (ไม่มี key นี้ใน URL) และคืนค่า default ได้เสมอ ค่าที่ผิดรูปแบบต้องตกเป็น default
//   ไม่ throw (กัน URL ที่แก้มือพังหน้า)
// - serialize: คืน undefined เมื่อเป็นค่า default (key จะถูกลบออกจาก URL)
// - debounce (ms): หน่วงการเขียนลง URL เหมือนตอนยิง API ไม่ replace ทุกตัวอักษรที่พิมพ์
export interface QueryParam<T> {
  parse: (raw: string | undefined) => T
  serialize: (value: T) => string | undefined
  debounce?: number
}

type Schema = Record<string, QueryParam<any>>
type ListQuery<S extends Schema> = { [K in keyof S]: Ref<S[K] extends QueryParam<infer T> ? T : never> }

// helper สำเร็จรูปของ QueryParam
export const queryParam = {
  // จำนวนเต็ม >= 1 เสมอ (?page=abc, ?page=-3 -> 1)
  page (): QueryParam<number> {
    return {
      parse: (raw) => {
        const n = Number.parseInt(raw ?? '', 10)
        return Number.isFinite(n) && n >= 1 ? n : 1
      },
      serialize: value => value > 1 ? String(value) : undefined
    }
  },
  // ข้อความค้นหา (ว่าง = ไม่มี)
  search (debounce = 300): QueryParam<string> {
    return { parse: raw => raw ?? '', serialize: value => value || undefined, debounce }
  },
  // ค่าได้เฉพาะในรายการ (ค่าอื่นถูกเมิน = undefined)
  oneOf<S extends string> (values: readonly S[]): QueryParam<S | undefined> {
    return { parse: raw => values.find(value => value === raw), serialize: value => value }
  }
}

function first (value: LocationQuery[string] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value
  return v ?? undefined
}

export function useListQuery<S extends Schema> (schema: S): ListQuery<S> {
  const route = useRoute()
  const router = useRouter()
  // จำชื่อ route ของหน้านี้ไว้ — ตอนออกจากหน้า route.query จะกลายเป็นของหน้าอื่น ต้องไม่เอามาเขียนทับ state
  const routeName = route.name

  const keys = Object.keys(schema)
  const refs: Record<string, Ref<unknown>> = {}
  // ค่าที่ "ถูกเขียนลง URL" ของแต่ละ key — key ที่มี debounce คือ ref ที่ตามหลังอยู่ ที่เหลือคือ ref เดียวกัน
  const written: Record<string, Ref<unknown>> = {}
  for (const key of keys) {
    const param = schema[key]
    refs[key] = shallowRef(param.parse(first(route.query[key])))
    written[key] = param.debounce ? useDebounce(refs[key], param.debounce) : refs[key]
  }

  // state -> URL
  watch(() => keys.map(key => written[key].value), () => {
    if (route.name !== routeName) return
    const next: LocationQueryRaw = { ...route.query }
    for (const key of keys) {
      const value = schema[key].serialize(written[key].value)
      if (value) next[key] = value
      else delete next[key]
    }
    router.replace({ query: next })
  })

  // URL -> state (back/forward หรือกดลิงก์ที่มี query ต่างจากที่แสดงอยู่)
  watch(() => route.query, (query) => {
    if (route.name !== routeName) return
    for (const key of keys) {
      const param = schema[key]
      const parsed = param.parse(first(query[key]))
      // ถ้า query ตรงกับค่าที่เราเพิ่งเขียนเอง แปลว่าเป็นเสียงสะท้อนของตัวเอง ห้ามเขียนทับ
      // (เช่น search ที่ผู้ใช้กำลังพิมพ์ต่ออยู่ ซึ่งนำหน้าค่าที่ debounce แล้ว)
      if (param.serialize(parsed) !== param.serialize(written[key].value)) refs[key].value = parsed
    }
  })

  return refs as ListQuery<S>
}
