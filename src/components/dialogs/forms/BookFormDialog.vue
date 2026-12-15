<template>
  <BaseDialog v-model="dialog" :name="prop.book ? t('BOOKS_EDIT') : t('BOOKS_ADD')" :loading-btn="prop.loading" max-width="480" @confirm="onConfirm" @close="onClose">
    <template #body>
      <v-form ref="formRef">
        <v-row>
          <v-col cols="12">
            <v-label for="book-title">{{ t('BOOKS_FIELD_TITLE') }}</v-label>
            <v-text-field v-model="form.title" id="book-title" :rules="rule.title" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>
          <v-col cols="6">
            <v-label for="book-price">{{ t('BOOKS_FIELD_PRICE') }}</v-label>
            <v-text-field
              v-model.number="form.price"
              id="book-price"
              :rules="rule.price"
              type="number"
              variant="outlined"
              density="compact"
              hide-details="auto"
              rounded
            />
          </v-col>
          <v-col cols="6">
            <v-label for="book-stock">{{ t('BOOKS_FIELD_STOCK') }}</v-label>
            <v-text-field
              v-model.number="form.stock"
              id="book-stock"
              :rules="rule.stock"
              type="number"
              variant="outlined"
              density="compact"
              hide-details="auto"
              rounded
            />
          </v-col>
          <v-col cols="12">
            <v-label for="book-author">{{ t('BOOKS_FIELD_AUTHOR') }}</v-label>
            <v-autocomplete
              v-model="form.authorId"
              v-model:search="authorSearch"
              id="book-author"
              :items="authorOptions"
              :loading="authorsLoading"
              :rules="rule.authorId"
              item-title="name"
              item-value="id"
              variant="outlined"
              density="compact"
              hide-details="auto"
              no-filter
              rounded
            />
          </v-col>
        </v-row>
      </v-form>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
  import type { Author } from '@/api/modules/authors/authors.types'
  import type { BookModel } from '@/api/modules/books/books.types'
  import { getAuthors, getAuthor } from '@/api/modules/authors/authors.api'

  interface Prop {
    book?: BookModel | null
    loading?: boolean
  }
  interface Emit {
    save: [payload: { title: string, price: number, stock: number, authorId: string }]
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()
  const dialog = defineModel<boolean>({ default: false })

  const { t } = useI18n()

  const formRef = useTemplateRef('formRef')
  const form = ref({ title: '', price: 0, stock: 0, authorId: '' })

  const authorOptions = ref<Author[]>([])
  const authorSearch = ref('')
  const authorsLoading = ref(false)
  const debouncedAuthorSearch = useDebounce(authorSearch, 300)

  const rule = computed(() => ({
    title: [(v: string) => !!v || t('BOOKS_FIELD_TITLE_REQUIRED')],
    price: [(v: number) => v >= 0 || t('BOOKS_FIELD_PRICE_INVALID')],
    stock: [(v: number) => v >= 0 || t('BOOKS_FIELD_STOCK_INVALID')],
    authorId: [(v: string) => !!v || t('BOOKS_FIELD_AUTHOR_REQUIRED')]
  }))

  async function searchAuthors (search: string) {
    authorsLoading.value = true
    try {
      const { items } = await getAuthors({ page: 1, limit: 20, search: search || undefined })
      authorOptions.value = items
    } finally {
      authorsLoading.value = false
    }
  }
  async function onConfirm () {
    const { valid } = await formRef.value!.validate()
    if (!valid) return
    emit('save', { ...form.value })
  }
  function onClose () {
    dialog.value = false
  }

  watch(debouncedAuthorSearch, value => searchAuthors(value))
  watch(dialog, async isOpen => {
    if (!isOpen) return

    authorSearch.value = ''
    if (prop.book) {
      const { title, price, stock, authorId } = prop.book
      form.value = { title, price, stock, authorId }
    } else {
      form.value = { title: '', price: 0, stock: 0, authorId: '' }
    }

    await searchAuthors('')
    if (prop.book && !authorOptions.value.some(a => a.id === prop.book!.authorId)) {
      const author = await getAuthor(prop.book.authorId)
      authorOptions.value = [author, ...authorOptions.value]
    }
  })
</script>
