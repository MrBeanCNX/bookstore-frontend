// Entry point ของแอป — ไฟล์นี้ทำหน้าที่แค่ 3 อย่าง: import CSS ระดับ global, สร้าง Vue app,
// ติดตั้ง plugin ทั้งหมดแล้ว mount ลง DOM ไม่ควรมี logic อื่นมากกว่านี้
import './styles/global.scss'
import { createApp } from 'vue'
import { registerPlugins } from '@/plugins'
import App from './App.vue'

const app = createApp(App)

// ติดตั้ง vuetify/pinia/i18n/router ทั้งหมดในคราวเดียว (ดู plugins/index.ts) แยกออกมาจากไฟล์นี้
// เพื่อให้ main.ts อ่านง่าย ไม่ต้องรู้รายละเอียดการตั้งค่าของแต่ละ plugin
registerPlugins(app)

app.mount('#app')
