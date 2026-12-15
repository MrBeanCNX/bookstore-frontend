// การตั้งค่าที่ผู้ใช้เลือกต้องไม่หายหลัง reload: theme ถูกจำผ่าน preferences store (pinia-plugin-persistedstate)
// และ registerPlugins() ส่งค่านั้นเข้า Vuetify ก่อน mount, <html lang> ตามภาษาเสมอ
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createApp, nextTick } from 'vue'

// โหลดโมดูลทั้งชุดใหม่ทุกครั้ง เพื่อจำลอง "เปิดแอปใหม่" โดย localStorage ยังเหมือนเดิม
async function bootApp () {
  vi.resetModules()
  const { registerPlugins } = await import('../index')
  const vuetify = (await import('../vuetify')).default
  const pinia = (await import('../pinia')).default
  const { usePreferencesStore } = await import('@/stores/preferences')
  registerPlugins(createApp({ render: () => null }))
  return { vuetify, preferences: usePreferencesStore(pinia) }
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = ''
})

// bootApp() import โมดูลทั้งชุด (router, Vuetify, stores) ใหม่ทุกเคส — ช้ากว่าปกติเมื่อรันพร้อมทั้ง suite จึงขยาย timeout
describe('theme persistence (preferences store)', { timeout: 30000 }, () => {
  it('starts with the light theme when nothing is stored', async () => {
    const { vuetify, preferences } = await bootApp()
    expect(preferences.theme).toBe('light')
    expect(vuetify.theme.global.name.value).toBe('light')
  })

  it('applies the stored theme to Vuetify before mount (survives a reload)', async () => {
    localStorage.setItem('preferences', JSON.stringify({ theme: 'dark' }))
    const { vuetify, preferences } = await bootApp()
    expect(preferences.theme).toBe('dark')
    expect(vuetify.theme.global.name.value).toBe('dark')
  })

  it('falls back to light when the stored value is unknown', async () => {
    localStorage.setItem('preferences', JSON.stringify({ theme: 'sepia' }))
    const { vuetify, preferences } = await bootApp()
    expect(preferences.theme).toBe('light')
    expect(vuetify.theme.global.name.value).toBe('light')
  })

  it('falls back to light when the stored data is corrupt', async () => {
    localStorage.setItem('preferences', '{not json')
    const { vuetify } = await bootApp()
    expect(vuetify.theme.global.name.value).toBe('light')
  })

  it('setTheme updates Vuetify and is stored, and a new boot restores it', async () => {
    const first = await bootApp()
    first.preferences.setTheme('dark')
    await nextTick()
    expect(first.vuetify.theme.global.name.value).toBe('dark')
    expect(JSON.parse(localStorage.getItem('preferences')!)).toEqual({ theme: 'dark' })

    const second = await bootApp()
    expect(second.vuetify.theme.global.name.value).toBe('dark')
  })

  it('setTheme ignores a name that is not a theme', async () => {
    const { preferences } = await bootApp()
    preferences.setTheme('neon')
    expect(preferences.theme).toBe('light')
  })
})

describe('document language', () => {
  it('sets <html lang> to the default locale on load', async () => {
    vi.resetModules()
    await import('../i18n')
    expect(document.documentElement.lang).toBe('th')
  })

  it('follows the locale when it changes', async () => {
    vi.resetModules()
    const i18n = (await import('../i18n')).default
    i18n.global.locale.value = 'en'
    await nextTick()
    expect(document.documentElement.lang).toBe('en')
  })
})
