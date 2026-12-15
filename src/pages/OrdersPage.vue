<template>
  <v-container class="position-relative h-100 pa-6" fluid>
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <p class="text-headline-medium font-weight-bold mb-0">{{ t('NAV_ORDERS') }}</p>
      <div class="d-flex align-center ga-4">
        <v-select
          v-model="status"
          :items="statusOptions"
          :label="t('ORDERS_FILTER_STATUS')"
          variant="outlined"
          density="compact"
          width="320"
          hide-details
          clearable
          rounded
        />
        <v-btn :to="{ name: 'OrderCreatePage' }" color="primary" prepend-icon="mdi-cart-plus" rounded>{{ t('ORDERS_NEW') }}</v-btn>
      </div>
    </div>

    <v-data-table :headers="headers" :items="orders" :loading="loading" :items-per-page="-1" :no-data-text="error ? t('ORDERS_LOAD_ERROR') : t('ORDERS_EMPTY')" hide-default-footer>
      <template #item.status="{ item }">
        <v-chip :color="statusColor(item.status)" size="small" variant="tonal"><span>{{ t(`ORDERS_STATUS_${item.status.toUpperCase()}`) }}</span></v-chip>
      </template>
      <template #item.createdAt="{ item }">
        <span>{{ formatDisplayDate(item.createdAt, 'DD MMM YYYY HH:mm') }}</span>
      </template>
      <template #item.actions="{ item }">
        <v-btn variant="text" size="small" @click="goToOrderDetailPage(item.id)">{{ t('ORDERS_VIEW') }}</v-btn>
      </template>
    </v-data-table>

    <div v-if="totalPages > 1" class="d-flex justify-end mt-4">
      <MyPagination v-model="page" :total-pages="totalPages" />
    </div>
  </v-container>
</template>

<script lang="ts" setup>
  import type { OrderStatus } from '@/api/modules/orders/orders.types'
  import { handleError } from '@/api/handler'

  const { t } = useI18n()
  const router = useRouter()
  const statuses: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

  const { page, status } = useListQuery({ page: queryParam.page(), status: queryParam.oneOf(statuses) })
  const { orders, loading, error, totalPages } = useOrders({
    page,
    status,
    onError: error => handleError(error, { showSnackbar: true, method: 'fetchOrders', prefixMessage: t('ORDERS_LOAD_ERROR') })
  })

  const statusOptions = computed(() => statuses.map(value => ({ title: t(`ORDERS_STATUS_${value.toUpperCase()}`), value })))
  const headers = computed(() => [
    { title: t('ORDERS_FIELD_ID'), key: 'id' },
    { title: t('ORDERS_FIELD_STATUS'), key: 'status' },
    { title: t('ORDERS_FIELD_CREATED_AT'), key: 'createdAt' },
    { title: '', key: 'actions', sortable: false, align: 'end' as const }
  ])

  function statusColor (status: OrderStatus) {
    return {
      pending: 'grey',
      confirmed: 'info',
      shipped: 'primary',
      delivered: 'success',
      cancelled: 'error'
    }[status]
  }
  function goToOrderDetailPage (id: string) {
    router.push({ name: 'OrderDetailPage', params: { id } })
  }
</script>

<style lang="scss" scoped>
</style>
