// Same hex values as src/styles/variable.scss (light palette) — keep both in sync manually, this file only
// adds the extra lighten/darken shades Vuetify's JS-level theme config needs that Sass doesn't.
// ชุดสีดิบ (hex) ของแอป ใช้เป็น input ให้ src/vuetify/index.ts ประกอบเป็น Vuetify theme (light/dark)
// อีกที — ไฟล์นี้เป็นแค่ข้อมูลสี ไม่ผูกกับ Vuetify type ใดๆ โดยตรง

// โครงของพาเลตต์ — light กับ dark ใช้ type เดียวกัน จึงต้องมีกลุ่มสีและเฉดครบเท่ากันเสมอ (ขาด/เกินแล้ว
// type-check ฟ้อง) การแปลงเป็นชื่อแบนของ Vuetify (เช่น 'primary-lighten-1') ทำที่จุดเดียวใน src/vuetify/index.ts
export interface Palette {
  primary: { base: string, lighten1: string }
  secondary: { base: string, lighten1: string, lighten2: string }
  error: { base: string, lighten1: string }
  warning: { base: string }
  success: { base: string }
  info: { base: string }
  grey: {
    base: string
    lighten1: string
    lighten2: string
    lighten3: string
    darken1: string
    darken2: string
    darken3: string
  }
}

export const lightColors: Palette = {
  primary: {
    base: '#3E6AA7',
    lighten1: '#6BA8FF'
  },
  secondary: {
    base: '#7CADF2',
    lighten1: '#BFDAFF',
    lighten2: '#E6F1FF'
  },
  error: {
    base: '#DF3750',
    lighten1: '#FFEAEB'
  },
  warning: {
    base: '#F5972C'
  },
  success: {
    base: '#25C196'
  },
  info: {
    base: '#1B5DD6'
  },
  grey: {
    base: '#6B717F',
    lighten1: '#B0B5BF',
    lighten2: '#D2D6D9',
    lighten3: '#E5E7EB',
    darken1: '#4C5564',
    darken2: '#394253',
    darken3: '#1F2A39'
  }
}

// ชุดสีธีมมืด — ไล่เฉดกลับด้านจากธีมสว่าง (เฉด lighten กลายเป็นโทนเข้ม, สีเน้นสว่างขึ้นให้อ่านบนพื้นเข้ม)
// ยังไม่ได้วัด contrast ratio อย่างเป็นทางการ — ตรวจก่อนใช้จริงกับ design ของโปรเจกต์ปลายทาง
export const darkColors: Palette = {
  primary: {
    base: '#6BA8FF',
    lighten1: '#9CC3FF'
  },
  secondary: {
    base: '#7CADF2',
    lighten1: '#2B4A75',
    lighten2: '#1F3556'
  },
  error: {
    base: '#FF6B7F',
    lighten1: '#4A1D24'
  },
  warning: {
    base: '#FFB45C'
  },
  success: {
    base: '#3DD9AE'
  },
  info: {
    base: '#5C95F0'
  },
  grey: {
    base: '#9AA1AE',
    lighten1: '#6B717F',
    lighten2: '#4C5564',
    lighten3: '#2A3342',
    darken1: '#B0B5BF',
    darken2: '#D2D6D9',
    darken3: '#E5E7EB'
  }
}
