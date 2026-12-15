<template>
  <v-card :ripple="prop.clickable" :to="prop.to" rounded="lg">
    <v-skeleton-loader v-if="prop.loading" :type="prop.skeletonType ?? 'list-item-avatar-two-line, text'" />
    <template v-else>
      <v-card-item>
        <template #prepend>
          <v-avatar :size="prop.avatarSize ?? 48" color="primary" variant="tonal" rounded="lg">
            <v-icon :icon="resolvedIcon" :size="prop.iconSize" />
          </v-avatar>
        </template>
        <template v-if="prop.admin || $slots.actions" #append>
          <slot name="actions">
            <v-btn :aria-label="t('A11Y_EDIT')" icon="mdi-pencil" variant="text" size="small" @click.stop="edit" />
            <v-btn :aria-label="t('A11Y_DELETE')" icon="mdi-delete" variant="text" size="small" color="error" @click.stop="remove" />
          </slot>
        </template>
        <v-card-title :class="prop.titleClass">{{ prop.title }}</v-card-title>
        <v-card-subtitle v-if="prop.subtitle">{{ prop.subtitle }}</v-card-subtitle>
      </v-card-item>
      <v-card-text v-if="$slots.default">
        <slot />
      </v-card-text>
    </template>
  </v-card>
</template>

<script lang="ts" setup>
  import type { RouteLocationRaw } from 'vue-router'

  interface Prop {
    icon?: string
    title?: string
    subtitle?: string
    loading?: boolean
    skeletonType?: string
    avatarSize?: number | string
    iconSize?: number | string
    titleClass?: string
    clickable?: boolean
    to?: RouteLocationRaw
    admin?: boolean
  }
  interface Emit {
    edit: []
    delete: []
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()

  const { t } = useI18n()

  const resolvedIcon = computed(() => prop.icon ?? 'mdi-book-open-page-variant')

  function edit () {
    emit('edit')
  }
  function remove () {
    emit('delete')
  }
</script>

<style lang="scss" scoped>
</style>
