<template>
  <v-container class="position-relative h-100 pa-6" fluid>
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <p class="text-headline-medium font-weight-bold mb-0">{{ t('NAV_CUSTOMERS') }}</p>
      <div class="d-flex align-center ga-4">
        <v-text-field
          v-model="search"
          :placeholder="t('CUSTOMERS_SEARCH_PLACEHOLDER')"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          width="320"
          hide-details
          clearable
          rounded
        />
        <v-btn color="primary" prepend-icon="mdi-plus" rounded @click="openCustomerFormDialog()">{{ t('CUSTOMERS_ADD') }}</v-btn>
      </div>
    </div>

    <v-data-table :headers="headers" :items="customers" :loading="loading" :no-data-text="error ? t('CUSTOMERS_LOAD_ERROR') : t('CUSTOMERS_EMPTY')" items-per-page="-1" hide-default-footer>
      <template #item.name="{ item }">
        <span class="text-primary text-decoration-underline cursor-pointer" @click="goToCustomerDetailPage(item.id)">{{ item.name }}</span>
      </template>
      <template #item.role="{ item }">
        <v-chip :color="item.role === 'admin' ? 'primary' : 'grey'" size="small" variant="tonal">
          <span>{{ item.role === 'admin' ? t('CUSTOMERS_ROLE_ADMIN') : t('CUSTOMERS_ROLE_CUSTOMER') }}</span>
        </v-chip>
      </template>
      <template #item.createdAt="{ item }">
        <span>{{ formatDisplayDate(item.createdAt, 'DD MMM YYYY') }}</span>
      </template>
      <template #item.actions="{ item }">
        <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" size="small" @click="openCustomerFormDialog(item)" />
        <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" size="small" color="error" @click="removeCustomer(item)" />
      </template>
    </v-data-table>

    <div v-if="totalPages > 1" class="d-flex justify-end mt-4">
      <MyPagination v-model="page" :total-pages="totalPages" />
    </div>
  </v-container>

  <CustomerFormDialog v-model="customerFormDialog" :customer="editingCustomer" :loading="customerFormDialogLoading" @save="saveCustomer" />
</template>

<script lang="ts" setup>
  import type { Customer } from '@/api/modules/customers/customers.types'
  import { handleError } from '@/api/handler'

  const { t } = useI18n()
  const router = useRouter()
  const confirmationStore = useConfirmationStore()
  const snackbarStore = useSnackbarStore()
  const { page, search } = useListQuery({ page: queryParam.page(), search: queryParam.search() })
  const { customers, loading, error, totalPages, createCustomer, updateCustomer, deleteCustomer } = useCustomers({
    page,
    search,
    onError: error => handleError(error, { showSnackbar: true, method: 'fetchCustomers', prefixMessage: t('CUSTOMERS_LOAD_ERROR') })
  })

  const customerFormDialog = shallowRef(false)
  const editingCustomer = shallowRef<Customer | null>(null)
  const customerFormDialogLoading = shallowRef(false)

  const headers = computed(() => [
    { title: t('CUSTOMERS_FIELD_NAME'), key: 'name' },
    { title: t('CUSTOMERS_FIELD_EMAIL'), key: 'email' },
    { title: t('CUSTOMERS_FIELD_ROLE'), key: 'role' },
    { title: t('CUSTOMERS_FIELD_CREATED_AT'), key: 'createdAt' },
    { title: '', key: 'actions', sortable: false, align: 'end' as const }
  ])

  function goToCustomerDetailPage (id: string) {
    router.push({ name: 'CustomerDetailPage', params: { id } })
  }
  function openCustomerFormDialog (customer?: Customer) {
    // ใช้ ?.id แทน ?? เพราะ @click="open...Dialog" (ลืมวงเล็บ) จะส่ง MouseEvent เข้ามาเป็น customer — event ไม่มี id จึงตกเป็น null (โหมดเพิ่ม)
    editingCustomer.value = customer?.id ? customer : null
    customerFormDialog.value = true
  }
  async function saveCustomer (payload: { name: string, email: string, password: string, phoneNumber?: string, role: 'customer' | 'admin' } | { name: string, phoneNumber?: string }) {
    customerFormDialogLoading.value = true
    try {
      if (editingCustomer.value) {
        await updateCustomer(editingCustomer.value.id, { name: payload.name, phoneNumber: payload.phoneNumber })
        snackbarStore.calling(t('CUSTOMERS_UPDATE_SUCCESS'), { type: 'success' })
      } else {
        await createCustomer(payload as { name: string, email: string, password: string, phoneNumber?: string, role: 'customer' | 'admin' })
        snackbarStore.calling(t('CUSTOMERS_CREATE_SUCCESS'), { type: 'success' })
      }
      customerFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: editingCustomer.value ? 'updateCustomer' : 'createCustomer' })
    } finally {
      customerFormDialogLoading.value = false
    }
  }
  async function removeCustomer (customer: Customer) {
    const confirmed = await confirmationStore.calling({
      name: `delete-customer-${customer.id}`,
      title: t('CUSTOMERS_DELETE_CONFIRM_TITLE'),
      description: t('CUSTOMERS_DELETE_CONFIRM_DESC', { name: customer.name }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteCustomer(customer.id)
      snackbarStore.calling(t('CUSTOMERS_DELETE_SUCCESS'), { type: 'success' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteCustomer' })
    }
  }
</script>

<style lang="scss" scoped>
</style>
