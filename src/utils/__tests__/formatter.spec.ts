// เทสต์ฟังก์ชัน format กลางของแอป — ส่วนที่ผูกกับ i18n ใช้ locale ของ instance จริง (สลับ en/th ใน test)
import { describe, it, expect, afterEach, vi } from 'vitest'
import i18n from '@/plugins/i18n'
import {
  formatDate,
  formatDisplayDate,
  dateInputDisplayFormat,
  formatDateTimeToISO,
  formatDifferenceTimeNow,
  formatNumber,
  normalizeAmount,
  formatAmount,
  normalizeThaiNationalId,
  formatThaiNationalIdInput,
  formatThaiNationalId,
  normalizeTaxId,
  formatTaxIdInput,
  formatDistance,
  formatDuration,
  normalizeThaiPhone,
  formatThaiPhone,
  toKebabCase,
  toPascalCase,
  toSnakeCase
} from '../formatter'

afterEach(() => {
  i18n.global.locale.value = 'th'
  vi.useRealTimers()
})

describe('formatDate', () => {
  it('returns empty string for empty / invalid input', () => {
    expect(formatDate('')).toBe('')
    expect(formatDate(null as never)).toBe('')
    expect(formatDate('not a date')).toBe('')
    expect(formatDate('31/02/2026')).toBe('')
  })

  it('formats ISO strings with the default and custom format', () => {
    expect(formatDate('2026-07-05T10:00:00')).toBe('2026-07-05')
    expect(formatDate('2026-07-05T10:00:00', { format: 'DD/MM/YYYY' })).toBe('05/07/2026')
  })

  it('converts a Buddhist-era DD/MM/YYYY input back to Gregorian', () => {
    expect(formatDate('05/07/2569')).toBe('2026-07-05')
    expect(formatDate('05/07/2026')).toBe('2026-07-05')
  })

  it('adds 543 to the year when useBuddhistYear is set', () => {
    expect(formatDate('2026-07-05T10:00:00', { format: 'DD/MM/YYYY', useBuddhistYear: true })).toBe('05/07/2569')
  })

  it('returns an ISO string when toISO is set', () => {
    expect(formatDate('2026-07-05T10:00:00Z', { toISO: true })).toBe('2026-07-05T10:00:00.000Z')
  })
})

describe('formatDisplayDate', () => {
  it('uses Gregorian years in English', () => {
    i18n.global.locale.value = 'en'
    expect(formatDisplayDate('2026-07-05T10:00:00')).toBe('05/07/2026')
  })

  it('uses Buddhist years in any non-English locale', () => {
    i18n.global.locale.value = 'th'
    expect(formatDisplayDate('2026-07-05T10:00:00')).toBe('05/07/2569')
  })
})

describe('dateInputDisplayFormat', () => {
  it('returns empty string for non-Date values', () => {
    expect(dateInputDisplayFormat(null)).toBe('')
    expect(dateInputDisplayFormat('2026-07-05')).toBe('')
  })

  it('formats a Date object', () => {
    i18n.global.locale.value = 'en'
    expect(dateInputDisplayFormat(new Date(2026, 6, 5))).toBe('05 Jul 2026')
  })
})

describe('formatDateTimeToISO', () => {
  it('converts compact datetime strings and defaults seconds / offset', () => {
    expect(formatDateTimeToISO('20260705T1430')).toBe('2026-07-05T14:30:00+07:00')
    expect(formatDateTimeToISO('20260705T143015', '+00:00')).toBe('2026-07-05T14:30:15+00:00')
  })

  it('throws on malformed input instead of guessing', () => {
    expect(() => formatDateTimeToISO('2026-07-05')).toThrow('Invalid datetime format')
  })
})

describe('formatDifferenceTimeNow', () => {
  const NOW = new Date('2026-07-05T12:00:00Z')
  const ago = (ms: number) => new Date(NOW.getTime() - ms)
  const MIN = 60_000
  const HOUR = 60 * MIN
  const DAY = 24 * HOUR

  it('returns empty string for empty input', () => {
    expect(formatDifferenceTimeNow('')).toBe('')
  })

  it.each([
    ['30 seconds', 30_000, 'Just now'],
    ['45 minutes', 45 * MIN, '45 minute(s) ago'],
    ['5 hours', 5 * HOUR, '5 hour(s) ago'],
    ['3 days', 3 * DAY, '3 day(s) ago']
  ])('picks the right unit for %s', (_label, ms, expected) => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    i18n.global.locale.value = 'en'
    expect(formatDifferenceTimeNow(ago(ms))).toBe(expected)
  })
})

describe('number / amount formatting', () => {
  it('formatNumber adds thousand separators and blanks NaN', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
    expect(formatNumber('1000')).toBe('1,000')
    expect(formatNumber('abc')).toBe('')
  })

  it('normalizeAmount keeps digits and the decimal point only', () => {
    expect(normalizeAmount('฿1,234.56')).toBe('1234.56')
    expect(normalizeAmount(null as never)).toBe('')
  })

  it('normalizeAmount keeps a leading minus only', () => {
    expect(normalizeAmount('-1,234.56')).toBe('-1234.56')
    expect(normalizeAmount('฿-5')).toBe('-5')
    expect(normalizeAmount(-5)).toBe('-5')
    expect(normalizeAmount('1-2')).toBe('12')
  })

  it('formatAmount handles numbers, dirty strings and fallbacks', () => {
    expect(formatAmount(1234.5)).toBe('1,234.5')
    expect(formatAmount('1,234.56')).toBe('1,234.56')
    expect(formatAmount(null)).toBe('')
    expect(formatAmount(undefined, 'en-US', '-')).toBe('-')
    expect(formatAmount('', 'en-US', '-')).toBe('-')
    // ข้อความที่ไม่ใช่ตัวเลขต้องได้ fallback ไม่ใช่ "0" (เคยเป็นบั๊ก: normalizeAmount('abc') = '' -> Number('') = 0)
    expect(formatAmount('abc', 'en-US', '-')).toBe('-')
    expect(formatAmount('abc')).toBe('')
    expect(formatAmount(0)).toBe('0')
    // เครื่องหมายลบต้องไม่หาย (เคยเป็นบั๊ก: '-5' -> '5')
    expect(formatAmount('-1,234.56')).toBe('-1,234.56')
    expect(formatAmount(-5)).toBe('-5')
    expect(formatAmount('-', 'en-US', '-')).toBe('-')
  })
})

describe('Thai national id / tax id', () => {
  it('normalizes to at most 13 digits', () => {
    expect(normalizeThaiNationalId('1-2345-67890-12-3')).toBe('1234567890123')
    expect(normalizeThaiNationalId('12345678901234567')).toBe('1234567890123')
    expect(normalizeThaiNationalId(null)).toBe('')
    expect(normalizeTaxId('0-1234-56789-01-2')).toBe('0123456789012')
  })

  it('formats progressively while typing (1-4-5-2-1)', () => {
    expect(formatThaiNationalIdInput('1')).toBe('1')
    expect(formatThaiNationalIdInput('12345')).toBe('1-2345')
    expect(formatThaiNationalIdInput('1234567890')).toBe('1-2345-67890')
    expect(formatThaiNationalIdInput('123456789012')).toBe('1-2345-67890-12')
    expect(formatThaiNationalIdInput('1234567890123')).toBe('1-2345-67890-12-3')
  })

  it('formatThaiNationalId needs all 13 digits, otherwise returns raw digits or fallback', () => {
    expect(formatThaiNationalId('1234567890123')).toBe('1-2345-67890-12-3')
    expect(formatThaiNationalId('12345')).toBe('12345')
    expect(formatThaiNationalId('')).toBe('-')
    expect(formatThaiNationalId(null, 'n/a')).toBe('n/a')
  })

  it('formats tax id progressively (2-1-5-1-4)', () => {
    expect(formatTaxIdInput('01')).toBe('01')
    expect(formatTaxIdInput('012')).toBe('01-2')
    expect(formatTaxIdInput('01234567')).toBe('01-2-34567')
    expect(formatTaxIdInput('012345678')).toBe('01-2-34567-8')
    expect(formatTaxIdInput('0123456789012')).toBe('01-2-34567-8-9012')
  })
})

describe('distance / duration', () => {
  it('formatDistance switches to km at 1000 m', () => {
    i18n.global.locale.value = 'en'
    expect(formatDistance(500)).toBe('500 m')
    expect(formatDistance(1500)).toBe('01.50 km')
  })

  it('formatDuration picks the largest fitting unit', () => {
    i18n.global.locale.value = 'en'
    expect(formatDuration(75)).toBe('01:15 min')
    expect(formatDuration(3661)).toBe('01:01:01 hr')
    expect(formatDuration(90061)).toBe('01:01:01 day')
  })
})

describe('Thai phone', () => {
  it('normalizes +66 to a leading 0 and caps at 10 digits', () => {
    expect(normalizeThaiPhone('+66 81 234 5678')).toBe('0812345678')
    expect(normalizeThaiPhone('08123456789999')).toBe('0812345678')
    expect(normalizeThaiPhone(null as never)).toBe('')
  })

  it('formats progressively as 0XX-XXX-XXXX', () => {
    expect(formatThaiPhone('08')).toBe('08')
    expect(formatThaiPhone('08123')).toBe('081-23')
    expect(formatThaiPhone('0812345678')).toBe('081-234-5678')
  })
})

describe('case conversion', () => {
  it.each([
    ['userName', 'user-name'],
    ['user_name', 'user-name'],
    ['XMLParser', 'xml-parser'],
    ['  hello world ', 'hello-world']
  ])('toKebabCase(%s) -> %s', (input, expected) => {
    expect(toKebabCase(input)).toBe(expected)
  })

  it.each([
    ['userName', 'user_name'],
    ['user-name', 'user_name'],
    ['XMLParser', 'xml_parser']
  ])('toSnakeCase(%s) -> %s', (input, expected) => {
    expect(toSnakeCase(input)).toBe(expected)
  })

  it.each([
    ['user_name', 'UserName'],
    ['user-name', 'UserName'],
    ['userName', 'UserName'],
    ['HELLO world', 'HelloWorld']
  ])('toPascalCase(%s) -> %s', (input, expected) => {
    expect(toPascalCase(input)).toBe(expected)
  })
})
