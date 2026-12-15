<template>
  <v-container class="pa-6" fluid>
    <v-btn class="mb-4" variant="text" prepend-icon="mdi-arrow-left" @click="goBack">{{ t('AUTHORS_BACK') }}</v-btn>

    <v-skeleton-loader v-if="loading" type="article" max-width="640" />

    <EntityCard
      v-else-if="!authorError && author"
      :title="author.name"
      :subtitle="author.email"
      title-class="text-h5"
      avatar-size="56"
      icon-size="32"
      icon="mdi-account-edit"
      max-width="640"
    >
      <template v-if="authStore.isAdmin" #actions>
        <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" @click="openAuthorFormDialog" />
        <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" color="error" @click="removeAuthor" />
      </template>
    </EntityCard>

    <v-alert v-else type="error" variant="tonal">{{ t('AUTHORS_LOAD_ERROR') }}</v-alert>
  </v-container>

  <AuthorFormDialog v-model="authorFormDialog" :author="author" :loading="authorFormDialogLoading" @save="saveAuthor" />
</template>

<script lang="ts" setup>
  import { handleError } from '@/api/handler'
  import { updateAuthor, deleteAuthor } from '@/api/modules/authors/authors.api'

  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const snackbarStore = useSnackbarStore()
  const routeId = useRouteId()
  const { author, loading, error: authorError, fetchAuthor } = useAuthor(routeId)
  const { confirm } = useRouteScopedConfirm(routeId)

  const authorFormDialog = shallowRef(false)
  const authorFormDialogLoading = shallowRef(false)

  function openAuthorFormDialog () {
    authorFormDialog.value = true
  }
  function goBack () {
    router.back()
  }
  async function saveAuthor (payload: { name: string, email: string }) {
    if (!author.value) return
    authorFormDialogLoading.value = true
    try {
      await updateAuthor(author.value.id, payload)
      await fetchAuthor()
      snackbarStore.calling(t('AUTHORS_UPDATE_SUCCESS'), { type: 'success' })
      authorFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'updateAuthor' })
    } finally {
      authorFormDialogLoading.value = false
    }
  }
  async function removeAuthor () {
    // จับ entity ที่ผู้ใช้ถูกถามไว้ก่อน await — หลังยืนยัน author.value อาจกลายเป็นคนอื่น (route เปลี่ยน) หรือ null
    const target = author.value
    if (!target) return
    const confirmed = await confirm(target.id, {
      name: `delete-author-${target.id}`,
      title: t('AUTHORS_DELETE_CONFIRM_TITLE'),
      description: t('AUTHORS_DELETE_CONFIRM_DESC', { name: target.name }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteAuthor(target.id)
      snackbarStore.calling(t('AUTHORS_DELETE_SUCCESS'), { type: 'success' })
      if (routeId() === target.id) router.push({ name: 'AuthorsPage' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteAuthor' })
    }
  }
</script>

<style lang="scss" scoped>
</style>
