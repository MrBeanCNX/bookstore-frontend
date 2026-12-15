<template>
  <v-container class="pa-6" fluid>
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <p class="text-headline-medium font-weight-bold mb-0">{{ t('ORDERS_NEW') }}</p>
      <v-text-field
        v-model="search"
        :placeholder="t('BOOKS_SEARCH_PLACEHOLDER')"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        width="320"
        hide-details
        clearable
        rounded
      />
    </div>

    <v-row>
      <v-col cols="12" md="8">
        <v-alert v-if="!loading && error" type="error" variant="tonal">{{ t('BOOKS_LOAD_ERROR') }}</v-alert>

        <v-row v-else>
          <template v-if="loading">
            <v-col v-for="n in 8" :key="n" cols="12" sm="6" lg="4">
              <BookCard loading />
            </v-col>
          </template>
          <template v-else>
            <v-col v-for="book in books" :key="book.id" cols="12" sm="6" lg="4">
              <BookCard :book>
                <template #actions>
                  <v-btn :disabled="book.stock <= 0" icon="mdi-cart-plus" variant="text" size="small" @click="cartStore.add(book)" />
                </template>
              </BookCard>
            </v-col>
          </template>
        </v-row>

        <div v-if="totalPages > 1" class="d-flex justify-end mt-4">
          <MyPagination v-model="page" :total-pages="totalPages" />
        </div>
      </v-col>

      <v-col cols="12" md="4">
        <v-card rounded="lg" class="pa-4">
          <p class="text-h6 font-weight-bold mb-4">{{ t('ORDERS_CART') }}</p>

          <v-alert v-if="!cartStore.items.length" type="info" variant="tonal" density="compact">{{ t('ORDERS_CART_EMPTY') }}</v-alert>

          <template v-else>
            <div v-for="item in cartStore.items" :key="item.bookId" class="d-flex align-center justify-space-between mb-3">
              <div>
                <p class="mb-0 font-weight-medium">{{ item.title }}</p>
                <p class="mb-0 text-caption text-grey-darken-1">฿{{ `${formatAmount(item.price)} x ${item.quantity}` }}</p>
              </div>
              <div class="d-flex align-center ga-1">
                <v-btn :aria-label="t('A11Y_DECREASE_QTY')" icon="mdi-minus" size="x-small" variant="text" @click="cartStore.setQuantity(item.bookId, item.quantity - 1)" />
                <span>{{ item.quantity }}</span>
                <v-btn :disabled="item.quantity >= item.stock" :aria-label="t('A11Y_INCREASE_QTY')" icon="mdi-plus" size="x-small" variant="text" @click="cartStore.setQuantity(item.bookId, item.quantity + 1)" />
                <v-btn :aria-label="t('A11Y_REMOVE_FROM_CART')" icon="mdi-delete" size="x-small" variant="text" color="error" @click="cartStore.remove(item.bookId)" />
              </div>
            </div>

            <v-divider class="my-4" />

            <div class="d-flex justify-space-between align-center mb-4">
              <p class="text-subtitle-1 font-weight-bold mb-0">{{ t('ORDERS_FIELD_TOTAL') }}</p>
              <p class="text-subtitle-1 font-weight-bold text-primary mb-0">฿{{ formatAmount(cartStore.totalPrice) }}</p>
            </div>

            <v-btn :loading="checkingOut" color="primary" block rounded @click="checkout">{{ t('ORDERS_CHECKOUT') }}</v-btn>
          </template>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
  import { handleError } from '@/api/handler'
  import { CartChangedError } from '@/stores/cart'

  const { t } = useI18n()
  const router = useRouter()
  const snackbarStore = useSnackbarStore()
  const cartStore = useCartStore()
  const { books, loading, error, page, search, totalPages } = useBooks({
    onError: error => handleError(error, { showSnackbar: true, method: 'fetchBooks', prefixMessage: t('BOOKS_LOAD_ERROR') })
  })

  const checkingOut = shallowRef(false)

  // เทียบตะกร้า (snapshot ราคา/สต๊อกที่อาจเก่าข้ามวัน) กับข้อมูลจริงของ backend แล้วเตือนถ้ามีอะไรเปลี่ยน
  // คืน true ถ้าตะกร้าถูกปรับ — error ของการตรวจเองไม่โชว์ (cart.validate ข้ามรายการที่ตรวจไม่ได้อยู่แล้ว)
  async function validateCart () {
    const changes = await cartStore.validate()
    // หน้าถูกปิดไปแล้วระหว่างรอ -> ไม่โชว์เตือนของหน้าที่ผู้ใช้ออกมาแล้ว
    if (unmounted || !changes.length) return false
    const titles = [...new Set(changes.map(change => change.title))].join(', ')
    snackbarStore.calling(t('ORDERS_CART_CHANGED', { items: titles }), { type: 'warning', timeout: 6000 })
    return true
  }
  async function checkout () {
    checkingOut.value = true
    // จดฉบับของตะกร้าและเจ้าของ "ก่อน" ตรวจ — ผลตรวจมีความหมายเฉพาะกับตะกร้าฉบับนี้ (ดู cart.checkout)
    const revision = cartStore.currentRevision()
    const owner = cartStore.ownerId
    try {
      // ตะกร้าเปลี่ยนตอนตรวจ -> หยุดให้ผู้ใช้ดูตะกร้าใหม่ก่อน ไม่ส่งออเดอร์ที่ราคา/จำนวนต่างจากที่เขาเห็น
      if (await validateCart() || unmounted) return
      const order = await cartStore.checkout({ expectedRevision: revision })
      // ระหว่างรอ POST มีการเปลี่ยน session (logout -> login คนอื่น) -> ออเดอร์เป็นของ session เก่า ไม่โชว์/ไม่พาไปในหน้าของคนใหม่
      if (cartStore.ownerId !== owner) return
      snackbarStore.calling(t('ORDERS_CHECKOUT_SUCCESS'), { type: 'success' })
      if (!unmounted) router.push({ name: 'OrderDetailPage', params: { id: order.id } })
    } catch (err) {
      if (err instanceof CartChangedError) {
        // ตะกร้าถูกแก้ระหว่างตรวจ: ถ้ายังอยู่หน้าเดิมกับเจ้าของเดิมให้เตือนว่ายังไม่ได้สั่ง (ผู้ใช้กดปุ่มไปแล้ว ต้องรู้ว่าไม่เกิดอะไรขึ้น)
        if (!unmounted && cartStore.ownerId === owner) {
          snackbarStore.calling(t('ORDERS_CART_EDITED'), { type: 'warning', timeout: 6000 })
        }
        return
      }
      handleError(err, { showSnackbar: true, method: 'createOrder' })
    } finally {
      checkingOut.value = false
    }
  }

  // true เมื่อหน้านี้ถูก unmount แล้ว — handler ที่ค้างอยู่ข้าม await (validate/POST) ต้องหยุดทำต่อเอง
  // ไม่งั้นจะ checkout/พาไปหน้าอื่นหลังผู้ใช้ออกจากหน้านี้ไปแล้ว (ตะกร้าเป็น store กลาง ยังอยู่ต่อได้)
  let unmounted = false
  onBeforeUnmount(() => { unmounted = true })
  onMounted(() => {
    if (cartStore.items.length) validateCart()
  })
</script>

<style lang="scss" scoped>
</style>
