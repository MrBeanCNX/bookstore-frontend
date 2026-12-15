<template>
  <EntityCard :title="prop.author?.name" :subtitle="prop.author?.email" :loading="prop.loading" :clickable="prop.clickable" icon="mdi-account-edit">
    <template v-if="prop.admin" #actions>
      <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" size="small" @click.stop="edit" />
      <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" size="small" color="error" @click.stop="remove" />
    </template>
  </EntityCard>
</template>

<script lang="ts" setup>
  import type { Author } from '@/api/modules/authors/authors.types'

  interface Prop {
    author?: Author
    loading?: boolean
    clickable?: boolean
    admin?: boolean
  }
  interface Emit {
    edit: []
    delete: []
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()

  const { t } = useI18n()

  function edit () {
    emit('edit')
  }
  function remove () {
    emit('delete')
  }
</script>

<style lang="scss" scoped>
</style>
