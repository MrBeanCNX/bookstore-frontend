// ล็อกให้ en.json กับ th.json มี key ชุดเดียวกันเสมอ — ถ้าเพิ่ม key ในภาษาเดียว spec นี้จะบอกว่าขาดที่ไหน
import { describe, it, expect } from 'vitest'
import en from '../en.json'
import th from '../th.json'

function flatten (obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    value !== null && typeof value === 'object'
      ? flatten(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`]
  )
}

describe('locale files', () => {
  const enKeys = flatten(en)
  const thKeys = flatten(th)

  it('th.json has every key that en.json has', () => {
    expect(enKeys.filter(key => !thKeys.includes(key))).toEqual([])
  })

  it('en.json has every key that th.json has', () => {
    expect(thKeys.filter(key => !enKeys.includes(key))).toEqual([])
  })

  it('has no empty translations', () => {
    const empty = (obj: Record<string, unknown>, name: string) =>
      flatten(obj).filter((key) => {
        const value = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj)
        return value === ''
      }).map(key => `${name}:${key}`)
    expect([...empty(en, 'en'), ...empty(th, 'th')]).toEqual([])
  })
})
