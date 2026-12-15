<template>
  <TopBar v-model="drawer" :profile="authStore.user" title="Base Structure Project" @edit-profile="openProfileFormDialog" @logout="logout" />
  <SideBar v-model="drawer" :items="sideBarItems" :permanent="mdAndUp" :user="sidebarUser" />
  <v-main>
    <RouterView />
  </v-main>

  <ProfileFormDialog v-model="profileDialog" :profile="authStore.user" :loading="profileLoading" @save="saveProfile" />
</template>

<script lang="ts" setup>
  import type { SideBarNavItem } from '@/components/layouts/SideBar.vue'
  import { handleError } from '@/api/handler'
  import { updateMe } from '@/api/modules/auth/auth.api'

  const { mdAndUp } = useDisplay()
  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const snackbarStore = useSnackbarStore()

  const drawer = shallowRef(mdAndUp.value)
  const profileDialog = shallowRef(false)
  const profileLoading = shallowRef(false)
  const sidebarUser = computed(() => authStore.user
    ? { name: authStore.user.name, subtitle: authStore.user.role }
    : undefined)

  const sideBarItems = computed<SideBarNavItem[]>(() => [
    { title: t('NAV_HOME'), icon: 'mdi-home-city', to: { name: 'HomePage' }, value: 'home' },
    { title: t('NAV_BOOKS'), icon: 'mdi-bookshelf', to: { name: 'BooksPage' }, value: 'books' },
    { title: t('NAV_AUTHORS'), icon: 'mdi-account-edit', to: { name: 'AuthorsPage' }, value: 'authors' },
    { title: t('NAV_ORDERS'), icon: 'mdi-cart', to: { name: 'OrdersPage' }, value: 'orders' },
    ...(authStore.isAdmin
      ? [{ title: t('NAV_CUSTOMERS'), icon: 'mdi-account-group', to: { name: 'CustomersPage' }, value: 'customers' }]
      : [])
  ])

  function openProfileFormDialog () {
    profileDialog.value = true
  }
  async function saveProfile (payload: { name: string, phoneNumber?: string }) {
    profileLoading.value = true
    try {
      await updateMe(payload)
      await authStore.fetchMe()
      snackbarStore.calling(t('PROFILE_UPDATE_SUCCESS'), { type: 'success' })
      profileDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'updateMe' })
    } finally {
      profileLoading.value = false
    }
  }
  async function logout () {
    await authStore.logout()
    router.push({ name: 'LoginPage' })
  }
</script>

<style lang="scss" scoped>
</style>
