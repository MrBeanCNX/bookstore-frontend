<template>
  <v-container class="pa-6" fluid>
    <v-btn class="mb-4" variant="text" prepend-icon="mdi-arrow-left" @click="goBack">{{ t('ORDERS_BACK') }}</v-btn>

    <v-skeleton-loader v-if="loading" type="article" max-width="640" />

    <v-alert v-else-if="error || !order" type="error" variant="tonal">{{ t('ORDERS_LOAD_ERROR') }}</v-alert>

    <v-card v-else rounded="lg" max-width="640">
      <v-card-item>
        <v-card-title class="text-h6">{{ `${t('ORDERS_FIELD_ID')}: ${order.id}` }}</v-card-title>
        <v-card-subtitle>{{ formatDisplayDate(order.createdAt, 'DD MMM YYYY HH:mm') }}</v-card-subtitle>
        <template #append>
          <v-chip :color="statusColor(order.status)" size="small" variant="tonal">{{ t(`ORDERS_STATUS_${order.status.toUpperCase()}`) }}</v-chip>
        </template>
      </v-card-item>

      <v-card-text>
        <v-table density="compact">
          <thead>
            <tr>
              <th>{{ t('ORDERS_FIELD_BOOK') }}</th>
              <th class="text-end">{{ t('ORDERS_FIELD_QUANTITY') }}</th>
              <th class="text-end">{{ t('ORDERS_FIELD_PRICE') }}</th>
              <th class="text-end">{{ t('ORDERS_FIELD_SUBTOTAL') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in order.items" :key="item.id">
              <td>{{ bookTitles[item.bookId] ?? item.bookId }}</td>
              <td class="text-end">{{ item.quantity }}</td>
              <td class="text-end">฿{{ formatAmount(item.priceAtPurchase) }}</td>
              <td class="text-end">฿{{ formatAmount(item.priceAtPurchase * item.quantity) }}</td>
            </tr>
          </tbody>
        </v-table>

        <div class="d-flex justify-space-between align-center mt-4">
          <p class="text-h6 font-weight-bold mb-0">{{ t('ORDERS_FIELD_TOTAL') }}</p>
          <p class="text-h6 font-weight-bold text-primary mb-0">฿{{ formatAmount(total) }}</p>
        </div>

        <div v-if="authStore.isAdmin" class="mt-6">
          <v-label>{{ t('ORDERS_UPDATE_STATUS') }}</v-label>
          <v-select
            v-model="selectedStatus"
            :items="statusOptions"
            :loading="statusLoading"
            variant="outlined"
            density="compact"
            hide-details
            rounded
            @update:model-value="updateStatus"
          />
        </div>

        <v-btn
          v-else-if="canCancel"
          :loading="cancelLoading"
          class="mt-6"
          color="error"
          variant="outlined"
          block
          rounded
          @click="cancelOrder"
        >
          <span>{{ t('ORDERS_CANCEL') }}</span>
        </v-btn>
      </v-card-text>
    </v-card>
  </v-container>
</template>

<script lang="ts" setup>
  import type { OrderStatus } from '@/api/modules/orders/orders.types'
  import { handleError } from '@/api/handler'
  import { updateOrderStatus, cancelOrder as cancelOrderApi } from '@/api/modules/orders/orders.api'
  import { getBook } from '@/api/modules/books/books.api'

  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const snackbarStore = useSnackbarStore()
  const routeId = useRouteId()
  const { order, loading, error, fetchOrder } = useOrder(routeId)
  const { confirm } = useRouteScopedConfirm(routeId)

  const selectedStatus = shallowRef<OrderStatus>()
  const statusLoading = shallowRef(false)
  const cancelLoading = shallowRef(false)
  const bookTitles = ref<Record<string, string>>({})
  const statuses: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

  const statusOptions = computed(() => statuses.map(value => ({ title: t(`ORDERS_STATUS_${value.toUpperCase()}`), value })))
  const total = computed(() => (order.value?.items ?? []).reduce((sum, item) => sum + item.priceAtPurchase * item.quantity, 0))
  const canCancel = computed(() => order.value?.status === 'pending' && order.value?.customerId === authStore.user?.id)

  watch(order, async value => {
    selectedStatus.value = value?.status
    if (!value?.items) return

    const missingIds = [...new Set(value.items.map(item => item.bookId))].filter(id => !(id in bookTitles.value))
    const books = await Promise.all(missingIds.map(id => getBook(id).catch(() => null)))
    books.forEach((book, index) => {
      if (book) bookTitles.value[missingIds[index]] = book.title
    })
  }, { immediate: true })

  function statusColor (status: OrderStatus) {
    return {
      pending: 'grey',
      confirmed: 'info',
      shipped: 'primary',
      delivered: 'success',
      cancelled: 'error'
    }[status]
  }
  function goBack () {
    router.back()
  }
  async function updateStatus (value: OrderStatus) {
    const target = order.value
    if (!target || value === target.status) return
    const orderId = target.id
    statusLoading.value = true
    try {
      await updateOrderStatus(orderId, value)
      // refetch เฉพาะเมื่อยังอยู่ที่ออเดอร์เดิม (ไม่งั้น fetchOrder จะไปโหลดออเดอร์ของ route ใหม่ซ้ำโดยไม่จำเป็น)
      if (routeId() === orderId) await fetchOrder()
      snackbarStore.calling(t('ORDERS_STATUS_UPDATE_SUCCESS'), { type: 'success' })
    } catch (err) {
      // order.value อาจเป็น null (route ใหม่กำลังโหลด) หรือเป็นออเดอร์อื่น — rollback selector เฉพาะเมื่อยังเป็นออเดอร์เดิม
      // แต่ต้องรายงาน error เสมอ ห้ามให้ navigation ทำให้ error path พังก่อนถึง handleError
      if (order.value?.id === orderId) selectedStatus.value = order.value.status
      handleError(err, { showSnackbar: true, method: 'updateOrderStatus' })
    } finally {
      statusLoading.value = false
    }
  }
  async function cancelOrder () {
    // จับออเดอร์ที่ผู้ใช้ถูกถามไว้ก่อน await — หลังยืนยัน order.value อาจกลายเป็นออเดอร์อื่น (route เปลี่ยน) หรือ null
    const target = order.value
    if (!target) return
    const confirmed = await confirm(target.id, {
      name: `cancel-order-${target.id}`,
      title: t('ORDERS_CANCEL_CONFIRM_TITLE'),
      description: t('ORDERS_CANCEL_CONFIRM_DESC'),
      image: 'confirmation-warning'
    })
    if (!confirmed) return

    cancelLoading.value = true
    try {
      await cancelOrderApi(target.id)
      if (routeId() === target.id) await fetchOrder()
      snackbarStore.calling(t('ORDERS_CANCEL_SUCCESS'), { type: 'success' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'cancelOrder' })
    } finally {
      cancelLoading.value = false
    }
  }
</script>

<style lang="scss" scoped>
</style>
