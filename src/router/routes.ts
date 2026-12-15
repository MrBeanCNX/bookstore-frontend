// ประกาศ route ทั้งหมดของแอปแบบ manual (ไม่มี unplugin-vue-router/vite-plugin-pages ติดตั้งอยู่ —
// ดังนั้นเพจใหม่ทุกหน้าใน src/pages/ ต้องมาเพิ่มใน array นี้เอง ไม่ auto-generate ให้)
import type { RouteRecordRaw } from 'vue-router'

// เพิ่ม field ที่ route meta รองรับ นอกเหนือจาก type ที่ vue-router มีมาให้เอง — ต้องประกาศแบบนี้
// (module augmentation) ไม่งั้น TypeScript จะ error ตอนเขียน meta: { requiresAuth: true } เพราะ
// ไม่รู้จัก field นี้
declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresAdmin?: boolean
  }
}

export const routes: RouteRecordRaw[] = [
  {
    // กลุ่ม route ที่ไม่ต้อง login (หน้า auth) — ใช้ BlankLayout.vue (ไม่มี sidebar/topbar)
    path: '/auth',
    component: () => import('@/layouts/BlankLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'LoginPage',
        component: () => import('@/pages/LoginPage.vue')
      }
    ]
  },
  {
    // กลุ่ม route หลักของแอป (ต้อง login ก่อนถึงเข้าได้ทั้งกลุ่ม — meta.requiresAuth: true ตรงนี้
    // ส่งต่อ (inherit) ลงไปให้ children ทุกตัวด้านล่างอัตโนมัติ ไม่ต้องเขียนซ้ำในแต่ละ child)
    // ใช้ DefaultLayout.vue (มี sidebar+topbar) — path "/" เป๊ะๆ ไม่มีหน้าของตัวเอง จึงมี child
    // path: '' ตัวเดียวที่ redirect ไปหน้า Home (ใช้ชื่อ route ไม่ใช่ '/home' ตรงๆ เพื่อไม่ผูกกับ URL)
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: { name: 'HomePage' }
      },
      {
        path: 'home',
        name: 'HomePage',
        component: () => import('@/pages/HomePage.vue')
      },
      {
        path: 'books',
        name: 'BooksPage',
        component: () => import('@/pages/BooksPage.vue')
      },
      {
        path: 'books/:id',
        name: 'BookDetailPage',
        component: () => import('@/pages/BookDetailPage.vue')
      },
      {
        path: 'authors',
        name: 'AuthorsPage',
        component: () => import('@/pages/AuthorsPage.vue')
      },
      {
        path: 'authors/:id',
        name: 'AuthorDetailPage',
        component: () => import('@/pages/AuthorDetailPage.vue')
      },
      {
        path: 'orders',
        name: 'OrdersPage',
        component: () => import('@/pages/OrdersPage.vue')
      },
      {
        // ต้องประกาศ "orders/new" ก่อน "orders/:id" ด้านล่าง (แม้ Vue Router 4+ จะจัดลำดับ static
        // segment ให้มี priority เหนือ dynamic param ให้อัตโนมัติอยู่แล้วก็ตาม) เพื่อให้อ่านโค้ดแล้ว
        // เห็นชัดว่า "new" ไม่ใช่ id ของออเดอร์ ไม่ใช่พึ่งพา behavior ภายในของ router เงียบๆ
        path: 'orders/new',
        name: 'OrderCreatePage',
        component: () => import('@/pages/OrderCreatePage.vue')
      },
      {
        path: 'orders/:id',
        name: 'OrderDetailPage',
        component: () => import('@/pages/OrderDetailPage.vue')
      },
      {
        // customers ทั้งโมดูลต้องเป็นแอดมิน (ตรงกับ backend ที่ requireAdmin ทุก endpoint ของ
        // customers) meta.requiresAdmin ตรงนี้ถูกเช็คใน router/index.ts beforeEach — ถ้า user
        // ที่ไม่ใช่แอดมินพยายามพิมพ์ URL ตรงๆ จะโดนเด้งกลับ HomePage ทันที
        path: 'customers',
        name: 'CustomersPage',
        meta: { requiresAdmin: true },
        component: () => import('@/pages/CustomersPage.vue')
      },
      {
        path: 'customers/:id',
        name: 'CustomerDetailPage',
        meta: { requiresAdmin: true },
        component: () => import('@/pages/CustomerDetailPage.vue')
      }
    ]
  },
  {
    // catch-all 404 — ต้องอยู่ "ท้ายสุด" ของ array และไม่ต้อง login (ใช้ BlankLayout ไม่มี meta) ผู้ใช้ที่
    // ยังไม่ล็อกอินพิมพ์ URL ผิดก็ยังเห็นหน้า 404 ไม่ถูกเด้งไป login ก่อน
    // (.*)* = รับได้ทุก path ลึกกี่ชั้นก็ได้ และเก็บ path เดิมไว้ใน route.params.pathMatch
    path: '/:pathMatch(.*)*',
    component: () => import('@/layouts/BlankLayout.vue'),
    children: [
      {
        path: '',
        name: 'NotFoundPage',
        component: () => import('@/pages/NotFoundPage.vue')
      }
    ]
  }
]
