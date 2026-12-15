<template>
  <v-container class="h-100 pa-6" fluid>
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-6">
      <p class="text-headline-medium font-weight-bold mb-0">{{ t('NAV_BOOKS') }}</p>
      <div class="d-flex align-center ga-4">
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
        <v-btn v-if="authStore.isAdmin" color="primary" prepend-icon="mdi-plus" rounded @click="openBookFormDialog()">{{ t('BOOKS_ADD') }}</v-btn>
      </div>
    </div>

    <template v-if="loading || books.length">
      <v-row>
        <template v-if="loading">
          <v-col v-for="n in 8" :key="n" cols="12" sm="6" md="4" lg="3">
            <BookCard loading />
          </v-col>
        </template>
        <template v-else>
          <v-col v-for="book in books" :key="book.id" cols="12" sm="6" md="4" lg="3">
            <BookCard :admin="authStore.isAdmin" :book clickable @click="goToBookDetailPage(book.id)" @edit="openBookFormDialog(book)" @delete="removeBook(book)" />
          </v-col>
        </template>
      </v-row>

      <div v-if="!loading && totalPages > 1" class="d-flex justify-end mt-6">
        <MyPagination v-model="page" :total-pages="totalPages" />
      </div>
    </template>

    <v-alert v-else-if="error" type="error" variant="tonal">{{ t('BOOKS_LOAD_ERROR') }}</v-alert>
    <v-alert v-else type="info" variant="tonal">{{ t('BOOKS_EMPTY') }}</v-alert>
  </v-container>

  <BookFormDialog v-model="bookFormDialog" :book="editingBook" :loading="bookFormDialogLoading" @save="saveBook" />
</template>

<script lang="ts" setup>
  import type { BookModel } from '@/api/modules/books/books.types'
  import { handleError } from '@/api/handler'

  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const confirmationStore = useConfirmationStore()
  const snackbarStore = useSnackbarStore()
  // page/search sync กับ URL query — refresh หรือแชร์ลิงก์แล้วตัวกรองยังอยู่
  const { page, search } = useListQuery({ page: queryParam.page(), search: queryParam.search() })
  const { books, loading, error, totalPages, createBook, updateBook, deleteBook } = useBooks({
    page,
    search,
    onError: error => handleError(error, { showSnackbar: true, method: 'fetchBooks', prefixMessage: t('BOOKS_LOAD_ERROR') })
  })

  const bookFormDialog = shallowRef(false)
  const bookFormDialogLoading = shallowRef(false)
  const editingBook = shallowRef<BookModel | null>(null)

  function goToBookDetailPage (id: string) {
    router.push({ name: 'BookDetailPage', params: { id } })
  }
  function openBookFormDialog (book?: BookModel) {
    // ใช้ ?.id แทน ?? เพราะ @click="open...Dialog" (ลืมวงเล็บ) จะส่ง MouseEvent เข้ามาเป็น book — event ไม่มี id จึงตกเป็น null (โหมดเพิ่ม)
    editingBook.value = book?.id ? book : null
    bookFormDialog.value = true
  }
  async function saveBook (payload: { title: string, price: number, stock: number, authorId: string }) {
    bookFormDialogLoading.value = true
    try {
      if (editingBook.value) {
        await updateBook(editingBook.value.id, payload)
        snackbarStore.calling(t('BOOKS_UPDATE_SUCCESS'), { type: 'success' })
      } else {
        await createBook(payload)
        snackbarStore.calling(t('BOOKS_CREATE_SUCCESS'), { type: 'success' })
      }
      bookFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: editingBook.value ? 'updateBook' : 'createBook' })
    } finally {
      bookFormDialogLoading.value = false
    }
  }
  async function removeBook (book: BookModel) {
    const confirmed = await confirmationStore.calling({
      name: `delete-book-${book.id}`,
      title: t('BOOKS_DELETE_CONFIRM_TITLE'),
      description: t('BOOKS_DELETE_CONFIRM_DESC', { title: book.title }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteBook(book.id)
      snackbarStore.calling(t('BOOKS_DELETE_SUCCESS'), { type: 'success' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteBook' })
    }
  }
</script>

<style lang="scss" scoped>
</style>
