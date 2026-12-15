<template>
  <v-container class="pa-6" fluid>
    <p class="text-headline-medium font-weight-bold mb-1">{{ t('HOME_GREETING', { name: authStore.user?.name }) }}</p>
    <p class="text-body-1 text-grey-darken-1 mb-6">{{ t('HOME_SUBTITLE') }}</p>

    <v-row>
      <v-col v-for="shortcut in shortcuts" :key="shortcut.value" cols="12" sm="6" md="3">
        <EntityCard :icon="shortcut.icon" :title="shortcut.title" :to="shortcut.to" clickable />
      </v-col>
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
  const { t } = useI18n()
  const authStore = useAuthStore()

  const shortcuts = computed(() => [
    { title: t('NAV_BOOKS'), icon: 'mdi-bookshelf', to: { name: 'BooksPage' }, value: 'books' },
    { title: t('NAV_AUTHORS'), icon: 'mdi-account-edit', to: { name: 'AuthorsPage' }, value: 'authors' },
    { title: t('NAV_ORDERS'), icon: 'mdi-cart', to: { name: 'OrdersPage' }, value: 'orders' },
    ...(authStore.isAdmin
      ? [{ title: t('NAV_CUSTOMERS'), icon: 'mdi-account-group', to: { name: 'CustomersPage' }, value: 'customers' }]
      : [])
  ])
</script>

<style lang="scss" scoped>
</style>
