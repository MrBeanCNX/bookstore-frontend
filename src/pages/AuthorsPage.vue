<template>
  <v-container class="position-relative h-100 pa-6" fluid>
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <p class="text-headline-medium font-weight-bold mb-0">{{ t('NAV_AUTHORS') }}</p>
      <div class="d-flex align-center ga-4">
        <v-text-field
          v-model="search"
          :placeholder="t('AUTHORS_SEARCH_PLACEHOLDER')"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          width="320"
          hide-details
          clearable
          rounded
        />
        <v-btn v-if="authStore.isAdmin" color="primary" prepend-icon="mdi-plus" rounded @click="openAuthorFormDialog()">{{ t('AUTHORS_ADD') }}</v-btn>
      </div>
    </div>

    <template v-if="loading || authors.length">
      <v-row>
        <template v-if="loading">
          <v-col v-for="n in 8" :key="n" cols="12" sm="6" md="4" lg="3">
            <AuthorCard loading />
          </v-col>
        </template>
        <v-col v-for="author in authors" v-else :key="author.id" cols="12" sm="6" md="4" lg="3">
          <AuthorCard :admin="authStore.isAdmin" :author clickable @click="goToAuthorDetailPage(author.id)" @edit="openAuthorFormDialog(author)" @delete="removeAuthor(author)" />
        </v-col>
      </v-row>

      <div v-if="!loading && totalPages > 1" class="position-absolute bottom-0 mb-6 mr-6 right-0">
        <MyPagination v-model="page" :total-pages="totalPages" />
      </div>
    </template>

    <v-alert v-else-if="error" type="error" variant="tonal">{{ t('AUTHORS_LOAD_ERROR') }}</v-alert>
    <v-alert v-else type="info" variant="tonal">{{ t('AUTHORS_EMPTY') }}</v-alert>
  </v-container>

  <AuthorFormDialog v-model="authorFormDialog" :author="editingAuthor" :loading="authorFormDialogLoading" @save="saveAuthor" />
</template>

<script lang="ts" setup>
  import type { Author } from '@/api/modules/authors/authors.types'
  import { handleError } from '@/api/handler'

  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const confirmationStore = useConfirmationStore()
  const snackbarStore = useSnackbarStore()
  const { page, search } = useListQuery({ page: queryParam.page(), search: queryParam.search() })
  const { authors, loading, error, totalPages, createAuthor, updateAuthor, deleteAuthor } = useAuthors({
    page,
    search,
    onError: error => handleError(error, { showSnackbar: true, method: 'fetchAuthors', prefixMessage: t('AUTHORS_LOAD_ERROR') })
  })

  const authorFormDialog = shallowRef(false)
  const authorFormDialogLoading = shallowRef(false)
  const editingAuthor = shallowRef<Author | null>(null)

  function goToAuthorDetailPage (id: string) {
    router.push({ name: 'AuthorDetailPage', params: { id } })
  }
  function openAuthorFormDialog (author?: Author) {
    // ใช้ ?.id แทน ?? เพราะ @click="open...Dialog" (ลืมวงเล็บ) จะส่ง MouseEvent เข้ามาเป็น author — event ไม่มี id จึงตกเป็น null (โหมดเพิ่ม)
    editingAuthor.value = author?.id ? author : null
    authorFormDialog.value = true
  }
  async function saveAuthor (payload: { name: string, email: string }) {
    authorFormDialogLoading.value = true
    try {
      if (editingAuthor.value) {
        await updateAuthor(editingAuthor.value.id, payload)
        snackbarStore.calling(t('AUTHORS_UPDATE_SUCCESS'), { type: 'success' })
      } else {
        await createAuthor(payload)
        snackbarStore.calling(t('AUTHORS_CREATE_SUCCESS'), { type: 'success' })
      }
      authorFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: editingAuthor.value ? 'updateAuthor' : 'createAuthor' })
    } finally {
      authorFormDialogLoading.value = false
    }
  }
  async function removeAuthor (author: Author) {
    const confirmed = await confirmationStore.calling({
      name: `delete-author-${author.id}`,
      title: t('AUTHORS_DELETE_CONFIRM_TITLE'),
      description: t('AUTHORS_DELETE_CONFIRM_DESC', { name: author.name }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteAuthor(author.id)
      snackbarStore.calling(t('AUTHORS_DELETE_SUCCESS'), { type: 'success' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteAuthor' })
    }
  }
</script>

<style lang="scss" scoped>
</style>
