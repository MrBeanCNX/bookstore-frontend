<template>
  <v-snackbar
    v-model="alert"
    :color="prop.color"
    :height="prop.height"
    :location="prop.location"
    :rounded="prop.rounded"
    :timeout="prop.timeout"
    :variant="prop.variant"
    :width="prop.width"
    class="mt-6"
    content-class="elevation-2 mt-6"
  >
    <div class="d-flex align-center justify-center">
      <v-img
        v-if="!prop.isIcon"
        :lazy-src="imageUrl"
        :src="imageUrl"
        class="mr-2"
        alt=""
        height="32"
        max-width="32"
        width="32"
      />
      <v-icon v-else :color="prop.type" :icon="icon" class="mr-2" size="32" />
      <p :class="`text-${prop.type}`" class="align-self-center font-weight-medium pb-0">{{ prop.message }}</p>
    </div>
  </v-snackbar>
</template>

<script lang="ts" setup>
  import { type Anchor, type Type, type Variant } from '@/types/global.types'

  interface Prop {
    message?:  string
    type?:     Type
    location?: Anchor
    width?:    string | number
    height?:   string | number
    variant?:  Variant
    color?:    string
    rounded?:  string | number
    timeout?:  string | number
    /** Bare filename override (no extension/path) under src/assets/images — defaults to "alert-{type}". */
    image?:    string
    isIcon?:   boolean
  }

  const prop = withDefaults(defineProps<Prop>(), {
    location: 'top',
    height: '66',
    width: 'auto',
    variant: 'elevated',
    rounded: 'xl',
    timeout: 5000,
    isIcon: false
  })
  const alert = defineModel<boolean>({ default: true })

  const icons: Record<Type, string> = {
    success: 'mdi-check-circle',
    error: 'mdi-alert-circle',
    warning: 'mdi-alert',
    info: 'mdi-information'
  }

  const imageName = computed(() => prop.image ?? `alert-${prop.type ?? 'success'}`)
  const imageUrl = computed(() => new URL(`../../assets/images/${imageName.value}.webp`, import.meta.url).href)
  const icon = computed(() => icons[prop.type ?? 'success'])
</script>

<style lang="scss" scoped>
</style>
