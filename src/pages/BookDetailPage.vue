<template>
  <v-container class="pa-6" fluid>
    <v-btn class="mb-4" variant="text" prepend-icon="mdi-arrow-left" @click="goBack">{{ t('BOOKS_BACK') }}</v-btn>

    <v-skeleton-loader v-if="loading" type="article" max-width="640" />

    <EntityCard
      v-else-if="!bookError && book"
      :title="book.title"
      :subtitle="t('BOOKS_STOCK', { number: book.stock })"
      title-class="text-h5"
      icon-size="32"
      avatar-size="56"
      icon="mdi-book-open-page-variant"
      max-width="640"
    >
      <template v-if="authStore.isAdmin" #actions>
        <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" @click="openBookFormDialog" />
        <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" color="error" @click="removeBook" />
      </template>
      <p class="text-h5 font-weight-bold text-primary mb-4">฿{{ formatAmount(book.price) }}</p>
      <p class="text-body-2 text-grey-darken-1 mb-0">{{ bookFieldAuthor }}</p>
    </EntityCard>

    <v-alert v-else type="error" variant="tonal">{{ t('BOOKS_LOAD_ERROR') }}</v-alert>
  </v-container>

  <BookFormDialog v-model="bookFormDialog" :loading="bookFormDialogLoading" :book @save="saveBook" />
</template>

<script lang="ts" setup>
  import type { Author } from '@/api/modules/authors/authors.types'
  import { onWatcherCleanup } from 'vue'
  import { handleError } from '@/api/handler'
  import { updateBook, deleteBook } from '@/api/modules/books/books.api'
  import { getAuthor } from '@/api/modules/authors/authors.api'

  const { t } = useI18n()
  const router = useRouter()
  const authStore = useAuthStore()
  const snackbarStore = useSnackbarStore()
  const routeId = useRouteId()
  const { book, loading, error: bookError, fetchBook } = useBook(routeId)
  const { confirm } = useRouteScopedConfirm(routeId)

  const author = shallowRef<Author | null>(null)
  const authorLoading = shallowRef(false)
  const bookFormDialog = shallowRef(false)
  const bookFormDialogLoading = shallowRef(false)
  const bookFieldAuthor = computed(() => `${t('BOOKS_FIELD_AUTHOR')} : ${authorLoading.value ? '...' : (author.value?.name ?? '-')}`)

  function openBookFormDialog () {
    bookFormDialog.value = true
  }
  function goBack () {
    router.back()
  }
  async function fetchAuthorData (authorId: string, isStale: () => boolean) {
    authorLoading.value = true
    try {
      const result = await getAuthor(authorId)
      if (!isStale()) author.value = result
    } catch {
      if (!isStale()) author.value = null
    } finally {
      if (!isStale()) authorLoading.value = false
    }
  }
  async function saveBook (payload: { title: string, price: number, stock: number, authorId: string }) {
    if (!book.value) return
    bookFormDialogLoading.value = true
    try {
      await updateBook(book.value.id, payload)
      await fetchBook()
      snackbarStore.calling(t('BOOKS_UPDATE_SUCCESS'), { type: 'success' })
      bookFormDialog.value = false
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'updateBook' })
    } finally {
      bookFormDialogLoading.value = false
    }
  }
  async function removeBook () {
    // จับ entity ที่ผู้ใช้ถูกถามไว้ก่อน await — หลังยืนยัน book.value อาจกลายเป็นเล่มอื่น (route เปลี่ยน) หรือ null
    const target = book.value
    if (!target) return
    const confirmed = await confirm(target.id, {
      name: `delete-book-${target.id}`,
      title: t('BOOKS_DELETE_CONFIRM_TITLE'),
      description: t('BOOKS_DELETE_CONFIRM_DESC', { title: target.title }),
      image: 'confirmation-delete'
    })
    if (!confirmed) return

    try {
      await deleteBook(target.id)
      snackbarStore.calling(t('BOOKS_DELETE_SUCCESS'), { type: 'success' })
      // ผู้ใช้อาจย้ายไปเล่มอื่นระหว่างรอลบ — พากลับรายการเฉพาะเมื่อยังอยู่ที่เล่มที่เพิ่งลบ
      if (routeId() === target.id) router.push({ name: 'BooksPage' })
    } catch (err) {
      handleError(err, { showSnackbar: true, method: 'deleteBook' })
    }
  }

  // ดึงผู้แต่งใหม่เฉพาะตอน authorId เปลี่ยนจริง (ไม่ใช่ทุกครั้งที่ book ถูก refetch เช่น หลังกดบันทึก
  // ที่ authorId เดิม) และล้างผู้แต่งเก่าทันทีเมื่อเปลี่ยนเล่ม — onWatcherCleanup ทำให้ response ของ
  // authorId เก่าที่มาช้ากว่าถูกทิ้ง ไม่เขียนทับผู้แต่งของเล่มปัจจุบัน
  watch(() => book.value?.authorId, async (authorId) => {
    author.value = null
    authorLoading.value = false
    if (!authorId) return

    let stale = false
    onWatcherCleanup(() => { stale = true })
    await fetchAuthorData(authorId, () => stale)
  }, { immediate: true })
</script>

<style lang="scss" scoped>
</style>
