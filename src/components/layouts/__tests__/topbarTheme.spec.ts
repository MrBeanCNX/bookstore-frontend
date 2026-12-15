// สวิตช์ theme ใน TopBar ต้องเขียนลง preferences store (แหล่งความจริงที่ถูกจำข้าม reload) ไม่ใช่เรียก Vuetify ตรงๆ
import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountInApp, resetBody, flushPromises } from '@/test/mount'
import { makeCustomer } from '@/test/fixtures'
import { usePreferencesStore } from '@/stores/preferences'
import TopBar from '../TopBar.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  resetBody()
})

function labelled (label: string) {
  return document.querySelector<HTMLElement>(`[aria-label="${label}"]`)
}

describe('TopBar theme switch', () => {
  it('updates the preferences store when a theme button is clicked', async () => {
    wrapper = mountInApp(TopBar, { props: { profile: makeCustomer(), title: 'Bookstore' } })
    const preferences = usePreferencesStore()
    expect(preferences.theme).toBe('light')

    labelled('Account menu')!.click()
    await flushPromises()
    labelled('Dark theme')!.click()
    await flushPromises()

    expect(preferences.theme).toBe('dark')
    expect(labelled('Dark theme')!.classList.contains('v-btn--active')).toBe(true)
  })
})
