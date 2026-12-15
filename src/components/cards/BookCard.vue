<template>
  <v-card :color="prop.color" :rounded="prop.rounded" :elevation="prop.elevation" :ripple="prop.clickable" :to="prop.to" class="book-card">
    <v-skeleton-loader v-if="prop.loading" :type="prop.skeletonType ?? 'image, article'" />
    <template v-else-if="prop.book">
      <div class="position-relative">
        <v-img :src="prop.book.image ?? undefined" :alt="prop.book.title" height="180" cover>
          <template #placeholder>
            <div class="d-flex align-center justify-center fill-height bg-grey-lighten-3">
              <v-icon icon="mdi-book-open-page-variant" size="48" color="grey" />
            </div>
          </template>
        </v-img>
        <div v-if="prop.admin || $slots.actions" class="position-absolute top-0 right-0 mt-3 mr-3">
          <slot name="actions">
            <v-btn :aria-label="t('A11Y_EDIT')" class="mr-3" icon="mdi-pencil" size="small" variant="flat" color="primary" @click.stop="edit" />
            <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" size="small" variant="flat" color="error" @click.stop="remove" />
          </slot>
        </div>
      </div>
      <v-card-item>
        <v-card-title>{{ prop.book.title }}</v-card-title>
        <v-card-subtitle class="d-flex align-center">
          <v-icon :icon="stockIcon" :color="stockColor" size="14" start />
          <span>{{ stockLabel }}</span>
        </v-card-subtitle>
      </v-card-item>
      <v-card-text>
        <p class="text-h6 font-weight-bold text-primary mb-2">
          <span>฿{{ formattedPrice }}</span>
          <span class="text-body-2 font-weight-regular text-grey-darken-1">· {{ stockCountLabel }}</span>
        </p>
        <p v-if="prop.book.detail" class="text-body-2 text-grey-darken-1 book-card__detail mb-0">{{ prop.book.detail }}</p>
      </v-card-text>
    </template>
  </v-card>
</template>

<script lang="ts" setup>
  import type { RouteLocationRaw } from 'vue-router'
  import type { BookModel } from '@/api/modules/books/books.types'

  interface Prop {
    book?: BookModel
    loading?: boolean
    skeletonType?: string
    clickable?: boolean
    to?: RouteLocationRaw
    admin?: boolean
    color?: string
    rounded?: string | number | boolean
    elevation?: string | number
  }
  interface Emit {
    edit: []
    delete: []
  }

  const prop = withDefaults(defineProps<Prop>(), {
    rounded: 'lg',
    elevation: '1'
  })
  const emit = defineEmits<Emit>()

  const { t } = useI18n()

  const inStock = computed(() => (prop.book?.stock ?? 0) > 0)
  const stockLabel = computed(() => t(inStock.value ? 'BOOKS_IN_STOCK' : 'BOOKS_OUT_OF_STOCK'))
  const stockIcon = computed(() => inStock.value ? 'mdi-check-circle' : 'mdi-close-circle')
  const stockColor = computed(() => inStock.value ? 'success' : 'error')
  const stockCountLabel = computed(() => t('BOOKS_STOCK', { number: prop.book?.stock ?? 0 }))
  const formattedPrice = computed(() => formatAmount(prop.book?.price))

  function edit () {
    emit('edit')
  }
  function remove () {
    emit('delete')
  }
</script>

<style lang="scss" scoped>
  .book-card__detail {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
</style>
