// รวมฟังก์ชัน format/normalize ข้อมูลที่ใช้ซ้ำได้ทั่วแอป (วันที่, ตัวเลข, เบอร์โทร, เลขบัตร ปชช./
// ภาษี ฯลฯ) — ฟังก์ชันในไฟล์นี้ทั้งหมด auto-import ได้เลยทุกที่ผ่าน unplugin-auto-import (ดู
// vite.config.mts dirs: ['src/utils/*.ts']) ไม่ต้อง import เองในแต่ละไฟล์
import i18n from '@/plugins/i18n'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import 'dayjs/locale/th'

// เปิดใช้ dayjs plugin ที่ให้ parse string ตาม format ที่กำหนดเอง (เช่น "DD/MM/YYYY") แบบเข้มงวด
// (strict mode) จำเป็นสำหรับ formatDate() ที่ต้องแยกให้ออกว่าปีที่รับมาเป็น พ.ศ. หรือ ค.ศ.
dayjs.extend(customParseFormat)

export interface FormatDateOptions {
  format?: string
  isThai?: boolean
  useBuddhistYear?: boolean
  useJsDateString?: boolean
  toISO?: boolean
}

// ฟังก์ชัน format วันที่หลักของไฟล์นี้ ฟังก์ชันอื่นๆ ด้านล่าง (formatDisplayDate,
// dateInputDisplayFormat) ล้วนเป็น wrapper ที่เรียกฟังก์ชันนี้อีกที
// การทำงาน:
// 1. ถ้า input เป็น string ที่มี "/" (เช่น "05/07/2569") จะ parse แบบเข้มงวดด้วย format "DD/MM/YYYY"
//    แล้วเช็คว่าปีมากกว่า 2400 ไหม (นั่นคือปี พ.ศ.) ถ้าใช่จะลบ 543 ออกให้กลายเป็น ค.ศ. ก่อนประมวลผลต่อ
//    (input แบบนี้มักมาจาก v-text-field ที่ผู้ใช้พิมพ์วันที่แบบไทยเข้ามาเอง)
// 2. ถ้าไม่ใช่ ให้ dayjs() parse ตามปกติ (รองรับ Date, timestamp, ISO string ฯลฯ)
// 3. ถ้า parse ไม่ผ่านเลย (isValid() เป็น false) คืนค่า string ว่างเสมอ ไม่ throw error
// 4. ปรับ locale ตาม isThai แล้ว format ตาม format ที่กำหนด, ถ้า useBuddhistYear จะแปลงปีในผลลัพธ์
//    ที่ format ออกมาแล้วจาก ค.ศ. เป็น พ.ศ. ด้วยการ string-replace ปีอีกที (ไม่ได้แปลงใน dayjs object)
export function formatDate (
  dateInput: Date | string | number,
  options: FormatDateOptions = {}
): string {
  const {
    format = 'YYYY-MM-DD',
    isThai = false,
    useBuddhistYear = false,
    useJsDateString = false,
    toISO = false
  } = options

  if (dateInput == null || dateInput === '') return ''

  let dayJS: dayjs.Dayjs

  if (typeof dateInput === 'string' && dateInput.includes('/')) {
    const parsed = dayjs(dateInput, 'DD/MM/YYYY', true)

    if (!parsed.isValid()) return ''

    const year = parsed.year()
    const isBE = year > 2400

    dayJS = isBE ? parsed.year(year - 543) : parsed
  } else {
    dayJS = dayjs(dateInput)
  }

  if (!dayJS.isValid()) return ''

  if (toISO) {
    return dayJS.toISOString()
  }

  if (useJsDateString) {
    const d = dayJS.toDate()

    if (useBuddhistYear) {
      const yearAD = d.getFullYear()
      const yearBE = yearAD + 543
      return d.toString().replace(String(yearAD), String(yearBE))
    }

    return d.toString()
  }

  let formatted = dayJS.locale(isThai ? 'th' : 'en').format(format)
  if (useBuddhistYear) {
    const yearAD = dayJS.year()
    const yearBE = yearAD + 543
    formatted = formatted.replace(String(yearAD), String(yearBE))
  }

  return formatted
}

// Wrapper ของ formatDate() ที่ตัด boilerplate isThai/useBuddhistYear ออก — เช็ค locale ปัจจุบันจาก
// i18n เอง (locale อะไรก็ตามที่ไม่ใช่ "en" ถือว่าเป็นไทย ใช้ พ.ศ.) นี่คือฟังก์ชันที่ควรใช้เวลาจะโชว์
// วันที่บนหน้าจอทั่วไป (เช่น OrderDetailPage.vue ใช้ตัวนี้โชว์วันที่สั่งซื้อ) เพราะ format ปรับตาม
// ภาษีปัจจุบันอัตโนมัติ ไม่ต้องเดา locale เอง
export function formatDisplayDate (
  dateInput: Date | string | number,
  format: string = 'DD/MM/YYYY'
): string {
  const isThai = i18n.global.locale.value !== 'en'
  return formatDate(dateInput, { format, isThai, useBuddhistYear: isThai })
}

// ใช้กับค่าจาก v-date-picker/v-input type=date ที่ให้ค่าเป็น JS Date object ตรงๆ (ไม่ใช่ string)
// เช็ค instanceof Date ก่อนเสมอเพราะ input อาจเป็น null/undefined ตอนยังไม่ได้เลือกวันที่
export function dateInputDisplayFormat (date: unknown): string {
  if (!date || !(date instanceof Date)) return ''
  return formatDisplayDate(date, 'DD MMM YYYY')
}

// แปลง string วันที่เวลาแบบไม่มีตัวคั่น (เช่น "20260705T1430" หรือ "20260705T143000") ให้เป็น
// ISO 8601 ที่มี timezone offset ต่อท้าย (default +07:00 คือเวลาไทย) — ใช้ตอนรับค่าจาก input ที่ไม่
// ใส่ตัวคั่นมาให้ (เช่นบาง native date picker) แล้วอยากส่งเป็น ISO string ไปให้ backend
// ถ้า format ไม่ตรง regex เลยจะ throw error ทันที (ตั้งใจ ไม่ fallback เงียบๆ เพราะถ้า parse วันที่ผิด
// แล้วส่งไป backend เงียบๆ อาจกลายเป็นบันทึกวันที่ผิดโดยไม่มีใครรู้)
export function formatDateTimeToISO (value: string, offset: string = '+07:00'): string {
  const match = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?$/)

  if (!match) {
    throw new Error('Invalid datetime format. Expected YYYYMMDDTHHmm or YYYYMMDDTHHmmss')
  }

  const [, year, month, day, hour, minute, second] = match

  return `${year}-${month}-${day}T${hour}:${minute}:${second ?? '00'}${offset}`
}

// แปลงเวลาให้เป็นข้อความ "เมื่อสักครู่ / X นาทีที่แล้ว / X ชั่วโมงที่แล้ว ..." (relative time) —
// ไล่เช็คจากหน่วยเล็กไปใหญ่ (นาที → ชั่วโมง → วัน → สัปดาห์ → เดือน → ปี) แล้วหยุดที่หน่วยแรกที่
// "พอดี" กับช่วงเวลานั้น เช่น ถ้าห่างกัน 45 นาทีจะได้ "45 นาทีที่แล้ว" ไม่ไล่ลงไปเช็คหน่วยที่ใหญ่กว่า
// ข้อความทั้งหมดดึงจาก i18n (locale ปัจจุบัน) ไม่ได้ hardcode ภาษาใดภาษาหนึ่ง
export function formatDifferenceTimeNow (timeInput: Date | string | number): string {
  if (timeInput == null || timeInput === '') return ''

  const dayJS = dayjs(timeInput)
  const now = dayjs()
  const diffInMinutes = now.diff(dayJS, 'minute')
  const diffInHours = now.diff(dayJS, 'hour')
  const diffInDays = now.diff(dayJS, 'day')
  const diffInWeeks = now.diff(dayJS, 'week')
  const diffInMonths = now.diff(dayJS, 'month')
  const diffInYears = now.diff(dayJS, 'year')
  if (diffInMinutes < 1) {
    return i18n.global.t('JUST_NOW')
  } else if (diffInMinutes < 60) {
    return i18n.global.t('MINUTES_AGO', { number: diffInMinutes })
  } else if (diffInHours < 24) {
    return i18n.global.t('HOURS_AGO', { number: diffInHours })
  } else if (diffInDays < 7) {
    return i18n.global.t('DAYS_AGO', { number: diffInDays })
  } else if (diffInWeeks < 4) {
    return i18n.global.t('WEEKS_AGO', { number: diffInWeeks })
  } else if (diffInMonths < 12) {
    return i18n.global.t('MONTHS_AGO', { number: diffInMonths })
  } else {
    return i18n.global.t('YEARS_AGO', { number: diffInYears })
  }
}

// ใส่ comma คั่นหลักพันให้ตัวเลข (เช่น 1234567 -> "1,234,567") — ใช้ locale 'en-US' ตายตัว (ไม่ใช่
// locale ปัจจุบันของแอป) เพราะรูปแบบคั่นหลักพันด้วย comma เป็นสากล ไม่ต้องเปลี่ยนตามภาษา
// ถ้า value แปลงเป็นตัวเลขไม่ได้ (NaN) คืนค่า string ว่างแทนที่จะโชว์ "NaN" บนหน้าจอ
export function formatNumber (value: number | string): string {
  const number = Number(value)
  if (isNaN(number)) return ''
  return number.toLocaleString('en-US')
}

// Strips everything except digits and the decimal point — a plain `\D` strip would also
// remove the "." in e.g. "1,234.56", corrupting the amount (1234.56 -> 123456).
// A "-" is kept only when it comes before the first digit/dot ("-5", "฿-5"), so a negative
// amount (refund, discount) keeps its sign while "1-2" is still just digits.
export function normalizeAmount (value: string | number): string {
  const text = String(value ?? '')
  return (/^[^\d.]*-/.test(text) ? '-' : '') + text.replace(/[^\d.]/g, '')
}

// ฟังก์ชัน format จำนวนเงินหลักของแอป — ใช้ทุกที่ที่โชว์ราคา (BookCard.vue, OrderDetailPage.vue ฯลฯ
// ผ่าน auto-import) รับได้ทั้ง number ตรงๆ และ string ดิบจาก backend/input (เผื่อมี comma ปนมาก่อน
// จะแปลงเป็นตัวเลขจริงๆ ก็ผ่าน normalizeAmount() ก่อน) ถ้า value ว่างหรือแปลงเป็นตัวเลขไม่ได้เลย
// จะคืนค่า fallback (default เป็น string ว่าง) แทนที่จะโชว์ "NaN" หรือ error บนหน้าจอ
export function formatAmount (
  value: string | number | null | undefined,
  locale: string = 'en-US',
  fallback: string = ''
): string {
  if (value == null || value === '') return fallback

  // normalizeAmount('abc') เหลือ '' และ Number('') เป็น 0 ไม่ใช่ NaN — ต้องเช็คก่อน ไม่งั้นข้อความที่ไม่ใช่
  // ตัวเลขจะโชว์เป็น "0" แทนที่จะเป็น fallback ตามที่คอมเมนต์ด้านบนสัญญาไว้
  const normalized = typeof value === 'string' ? normalizeAmount(value) : value
  if (normalized === '') return fallback
  const amount = Number(normalized)
  if (Number.isNaN(amount)) return fallback

  return amount.toLocaleString(locale)
}

// helper กลาง: ตัดทุกอย่างที่ไม่ใช่ตัวเลขทิ้ง แล้วจำกัดความยาวไม่ให้เกิน maxLength — ใช้เป็นฐานให้
// normalizeThaiNationalId/normalizeTaxId ด้านล่าง (โครงสร้างเลข ปชช. กับเลขผู้เสียภาษีของไทยเป็น
// เลข 13 หลักเหมือนกัน ต่างกันแค่รูปแบบขีดคั่นตอนแสดงผล)
function normalizeDigits (input: string | number | null | undefined, maxLength: number): string {
  return String(input ?? '').replace(/\D/g, '').slice(0, maxLength)
}

// ดึงเฉพาะตัวเลขจาก input ที่อาจมีขีด/ช่องว่างปนมา คืนเป็นเลข ปชช. ดิบ 13 หลัก (ไม่มีขีดคั่น)
export function normalizeThaiNationalId (input?: string | number | null): string {
  return normalizeDigits(input, 13)
}

// ใส่ขีดคั่นเลขบัตร ปชช. แบบ "ใส่ระหว่างพิมพ์" (progressive) — ทำงานตามความยาวที่พิมพ์มาถึง ณ ขณะนั้น
// ยังไม่ครบ 13 หลักก็ใส่ขีดคั่นเท่าที่มีข้อมูล ให้ผู้ใช้เห็นรูปแบบระหว่างพิมพ์ (1-4-5-2-1) โดยไม่ต้อง
// รอพิมพ์ครบก่อนถึงจะฟอร์แมต ต่างจาก formatThaiNationalId() ด้านล่างที่ต้องการเลขครบ 13 หลักแล้วเท่านั้น
export function formatThaiNationalIdInput (input?: string | number | null): string {
  const digits = normalizeThaiNationalId(input)

  if (digits.length <= 1) return digits
  if (digits.length <= 5) return `${digits[0]}-${digits.slice(1)}`
  if (digits.length <= 10) return `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5)}`
  if (digits.length <= 12) return `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10)}`

  return `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits[12]}`
}

// สำหรับ "แสดงผล" เลข ปชช. ที่บันทึกไว้แล้ว (ครบ 13 หลักเสมอ) — ถ้าเลขไม่ครบ 13 หลัก (ข้อมูลเสีย/
// ไม่สมบูรณ์) จะคืนเลขดิบไปตรงๆ โดยไม่ใส่ขีด กันการใส่ขีดผิดตำแหน่งกับเลขที่ไม่ถูกต้อง ถ้าไม่มีเลขเลย
// คืนค่า fallback (default "-")
export function formatThaiNationalId (input?: string | number | null, fallback: string = '-'): string {
  const digits = normalizeThaiNationalId(input)
  if (!digits) return fallback
  if (digits.length !== 13) return digits

  return `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits[12]}`
}

// เหมือน normalizeThaiNationalId แต่สำหรับเลขผู้เสียภาษี (ก็เป็นเลข 13 หลักเหมือนกัน แยกฟังก์ชันไว้
// ให้ชื่อสื่อความหมายตามบริบทที่ใช้ ไม่ได้ต่างกันที่ตรรกะ)
export function normalizeTaxId (input?: string | number | null): string {
  return normalizeDigits(input, 13)
}

// ใส่ขีดคั่นเลขผู้เสียภาษีแบบ progressive เหมือน formatThaiNationalIdInput() แต่รูปแบบขีดคั่นต่างกัน
// (2-1-5-1-4 แทนที่จะเป็น 1-4-5-2-1) ตามมาตรฐานการแสดงเลขผู้เสียภาษีของไทย
export function formatTaxIdInput (input?: string | number | null): string {
  const digits = normalizeTaxId(input)

  if (digits.length <= 2) return digits
  if (digits.length <= 3) return `${digits.slice(0, 2)}-${digits.slice(2)}`
  if (digits.length <= 8) return `${digits.slice(0, 2)}-${digits.slice(2, 3)}-${digits.slice(3)}`
  if (digits.length <= 9) return `${digits.slice(0, 2)}-${digits.slice(2, 3)}-${digits.slice(3, 8)}-${digits.slice(8)}`

  return `${digits.slice(0, 2)}-${digits.slice(2, 3)}-${digits.slice(3, 8)}-${digits.slice(8, 9)}-${digits.slice(9, 13)}`
}

// แปลงระยะทางเป็นเมตร (number) ให้เป็นข้อความอ่านง่าย — ถ้า >= 1000 เมตร แปลงเป็นกิโลเมตร ทศนิยม
// 2 ตำแหน่ง (เช่น 1500 -> "01.50 กม.") ไม่ถึง 1000 เมตร โชว์เป็นเมตรตรงๆ ไม่ปัดหน่วย
export function formatDistance (distance: number): string {
  if (distance >= 1000) {
    const km = (distance / 1000).toFixed(2)
    return `${km.padStart(5, '0')} ${i18n.global.t('KM')}`
  }
  return `${distance} ${i18n.global.t('M')}`
}

// แปลงจำนวนวินาที (number) เป็นข้อความนับถอยหลัง/ระยะเวลารูปแบบนาฬิกา — เลือกหน่วยที่ใหญ่ที่สุดที่
// "พอดี" กับ input มาโชว์เป็นหน่วยท้าย: มีวัน (d>0) โชว์ "DD:HH:MM วัน", ไม่มีวันแต่มีชั่วโมง (h>0)
// โชว์ "HH:MM:SS ชม.", ถ้าไม่ถึงชั่วโมงเลยโชว์แค่ "MM:SS นาที" — ใช้กับ countdown/timer UI
export function formatDuration (seconds: number): string {
  const totalSeconds = Math.floor(seconds)
  const minutes = Math.floor(totalSeconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  const s = totalSeconds % 60
  const m = minutes % 60
  const h = hours % 24
  const d = days

  if (d > 0) {
    return `${String(d).padStart(2, '0')}:${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${i18n.global.t('DAY')}`
  } else if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${i18n.global.t('HOUR')}`
  } else {
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${i18n.global.t('MINUTE')}`
  }
}

// ตัดให้เหลือแต่ตัวเลข แล้วแปลงรูปแบบรหัสประเทศ +66 ให้กลับเป็นเลข 0 นำหน้าแบบไทย (เช่น
// "66812345678" หรือ "+66812345678" ที่ผ่านการ strip ตัวอักษรแล้วเหลือ "66812345678" -> "0812345678")
// จำกัดไว้ที่ 10 หลัก (ความยาวเบอร์มือถือไทยมาตรฐาน 0XX-XXX-XXXX)
export function normalizeThaiPhone (input: string) {
  let digits = (input ?? '').replace(/\D/g, '')

  if (digits.startsWith('66')) {
    digits = '0' + digits.slice(2)
  }

  digits = digits.slice(0, 10)

  return digits
}

// ใส่ขีดคั่นเบอร์โทรแบบไทย (0XX-XXX-XXXX) แบบ progressive เหมือนกลุ่มฟังก์ชัน formatXxxInput อื่นๆ
// ในไฟล์นี้ — ใส่ขีดคั่นเท่าที่มีข้อมูล ไม่ต้องรอพิมพ์ครบ 10 หลักก่อน
export function formatThaiPhone (input: string) {
  const d = normalizeThaiPhone(input)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
}

// กลุ่มฟังก์ชันแปลงรูปแบบตัวอักษร (case conversion) — ใช้แปลงชื่อ field/variable ไปมาระหว่าง
// รูปแบบต่างๆ เช่น ตอนสร้างชื่อ CSS class หรือ property name แบบอัตโนมัติจาก string อื่น

// แปลงเป็น kebab-case (คั่นด้วยขีดกลาง ตัวพิมพ์เล็กหมด) เช่น "userName" หรือ "user_name" -> "user-name"
// step 1: แปลง underscore/ช่องว่างเป็นขีดกลางก่อน
// step 2-3: ใส่ขีดกลางคั่นระหว่างจุดที่ตัวพิมพ์เล็ก/ตัวเลขต่อด้วยตัวพิมพ์ใหญ่ (camelCase boundary)
//           และระหว่างกลุ่มตัวพิมพ์ใหญ่ติดกันที่ตามด้วยตัวพิมพ์เล็ก (เช่น "XMLParser" -> "XML-Parser")
// step 4-6: แปลงเป็นตัวพิมพ์เล็กทั้งหมด แล้วยุบขีดกลางซ้ำและตัดขีดกลางหัว-ท้ายทิ้ง
export function toKebabCase (input: string): string {
  return input
    .replace(/[_\s]+/g, '-')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// แปลงเป็น PascalCase (ตัวแรกของทุกคำเป็นตัวใหญ่ ไม่มีตัวคั่น) เช่น "user_name" หรือ "user-name"
// -> "UserName" — แยกคำด้วยช่องว่าง/ขีดกลาง/underscore ก่อน (รวมถึงแยกตรงรอยต่อ camelCase) แล้ว
// map แต่ละคำให้ตัวแรกใหญ่ ตัวที่เหลือเล็ก ก่อนต่อกันโดยไม่มีตัวคั่น
export function toPascalCase (input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('')
}

// แปลงเป็น snake_case (คั่นด้วย underscore ตัวพิมพ์เล็กหมด) — ตรรกะเหมือน toKebabCase() เป๊ะ
// ต่างกันแค่ใช้ "_" แทน "-" เป็นตัวคั่น
export function toSnakeCase (input: string): string {
  return input
    .replace(/[-\s]+/g, '_')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .toLowerCase()
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}
