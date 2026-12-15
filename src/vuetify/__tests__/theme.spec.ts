// light กับ dark ต้องมีสีครบชุดเดียวกัน และ dark ต้องเป็นพาเลตต์ของตัวเองจริง (ไม่ใช่ copy ของ light)
import { describe, it, expect } from 'vitest'
import { light, dark } from '../index'
import { lightColors, darkColors } from '../color'

describe('vuetify themes', () => {
  it('flags light as light and dark as dark', () => {
    expect(light.dark).toBe(false)
    expect(dark.dark).toBe(true)
  })

  it('defines exactly the same color names in both themes', () => {
    expect(Object.keys(dark.colors!).sort()).toEqual(Object.keys(light.colors!).sort())
  })

  it('maps nested palette shades to Vuetify flat names', () => {
    expect(light.colors).toMatchObject({
      primary: lightColors.primary.base,
      'primary-lighten-1': lightColors.primary.lighten1,
      'grey-darken-3': lightColors.grey.darken3
    })
    expect(dark.colors).toMatchObject({
      primary: darkColors.primary.base,
      'secondary-lighten-2': darkColors.secondary.lighten2,
      'grey-lighten-3': darkColors.grey.lighten3
    })
  })

  it('uses valid hex values everywhere', () => {
    for (const theme of [light, dark]) {
      for (const value of Object.values(theme.colors!)) {
        expect(value).toMatch(/^#[0-9A-Fa-f]{6}$/)
      }
    }
  })

  it('gives dark its own palette instead of copying light', () => {
    expect(dark.colors!.primary).not.toBe(light.colors!.primary)
    expect(dark.colors!['grey-lighten-3']).not.toBe(light.colors!['grey-lighten-3'])
  })
})
