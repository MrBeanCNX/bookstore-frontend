<template>
  <v-container class="pa-6" fluid>
    <v-btn class="mb-4" variant="text" prepend-icon="mdi-arrow-left" @click="goBack">{{ t('CUSTOMERS_BACK') }}</v-btn>

    <v-skeleton-loader v-if="loading" type="article" max-width="640" />

    <EntityCard
      v-else-if="!customerError && customer"
      :title="customer.name"
      :subtitle="customer.email"
      title-class="text-h5"
      icon-size="32"
      avatar-size="56"
      icon="mdi-account-group"
      max-width="640"
    >
      <template #actions>
        <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" @click="openCustomerFormDialog" />
        <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" color="error" @click="removeCustomer" />
      </template>
      <p class="text-body-2 text-grey-darken-1 mb-1">{{ `${t('CUSTOMERS_FIELD_ROLE')}: ${customer.role === 'admin' ? t('CUSTOMERS_ROLE_ADMIN') : t('CUSTOMERS_ROLE_CUSTOMER')}` }}</p>
      <p class="text-body-2 text-grey-darken-1 mb-0">{{ `${t('CUSTOMERS_FIELD_PHONE')}: ${customer.phoneNumber ?? '-'}` }}</p>
    </EntityCard>

    <v-alert v-else type="error" variant="tonal">{{ t('CUSTOMERS_LOAD_ERROR') }}</v-alert>
  </v-container>

  <CustomerFormDialog v-model="customerFormDialog" :customer="customer" :loading="customerFormDialogLoading" @save="saveCustomer" />
</template>

<script lang="ts" setup>
  import { handleError } from '@/api/handler'
  import { updateCustomer, deleteCustomer } from '@/api/modules/customers/customers.api'

  const { t } = useI18n()
  const router = useRouter()
  const snackbarStore = useSnackbarStore()
  const routeId = useRouteId()
  const { customer, loading, error: customerError, fetchCustomer } = useCustomer(routeId)
  const { confirm } = useRouteScopedConfirm(routeId)

  const customerFormDialog = shallowRef(false)
  const customerFormDialogLoading = shallowRef(false)

  function openCustomerFormDialog () {
    customerFormDialog.value = true
  }
  function goBack () {
    router.back()
  }
  async function saveCustomer (payload: { name: string, email: string, password: string, phoneNumber?: string, role: 'customer' | 'admin' } | { name: string, phoneNumber?: string }) {
    if (!customer.value) return
    customerFormDialogLoading.value = true
    try {
      await updateCustomer(customer.value.id, { name: payload.name, phoneNumber: payload.phoneNumber })
      await fetchCustomer()
      snackbarStore.calling(t('CUSTOMERS_UPDATE_SUCCESS'), { type: 'success' })
      customerFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'updateCustomer' })
    } finally {
      customerFormDialogLoading.value = false
    }
  }
  async function removeCustomer () {
    // จับ entity ที่ผู้ใช้ถูกถามไว้ก่อน await — หลังยืนยัน customer.value อาจกลายเป็นคนอื่น (route เปลี่ยน) หรือ null
    const target = customer.value
    if (!target) return
    const confirmed = await confirm(target.id, {
      name: `delete-customer-${target.id}`,
      title: t('CUSTOMERS_DELETE_CONFIRM_TITLE'),
      description: t('CUSTOMERS_DELETE_CONFIRM_DESC', { name: target.name }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteCustomer(target.id)
      snackbarStore.calling(t('CUSTOMERS_DELETE_SUCCESS'), { type: 'success' })
      if (routeId() === target.id) router.push({ name: 'CustomersPage' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteCustomer' })
    }
  }
</script>

<style lang="scss" scoped>
</style>
