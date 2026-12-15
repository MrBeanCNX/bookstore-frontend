<template>
  <BaseDialog
    v-model="confirmationStore.alert"
    :width="prop.width"
    :max-width="prop.maxWidth"
    :max-height="prop.maxHeight"
    :name-confirm-button="prop.nameConfirmBtn"
    :name-cancel-button="prop.nameCancelBtn"
    body-class="d-flex flex-column justify-center align-center pt-6"
    content-class="rounded-xl"
    persistent
    hide-header
    @confirm="confirm"
    @close="close"
  >
    <template #body>
      <div class="d-flex justify-center mb-6">
        <v-img :src="image" alt="" width="120" height="120" />
      </div>
      <p v-if="!prop.isCustomTitle" class="text-grey-darken-1 text-center text-subtitle-1 font-weight-semibold">{{ prop.title }}</p>
      <p v-else v-html="sanitizedTitle" />
      <p v-if="!prop.isCustomDescription" class="text-grey-darken-4 text-center text-grey-darken-3 text-body-large font-weight-regular">{{ prop.description }}</p>
      <p v-else v-html="sanitizedDescription" />
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
  import DOMPurify from 'dompurify'

  interface Prop {
    name:                 string
    title:                string
    description?:         string
    image?:               string
    nameConfirmBtn?:      string
    nameCancelBtn?:       string
    width?:               string | number
    height?:              string | number
    maxWidth?:            string | number
    maxHeight?:           string | number
    isCustomTitle?:       boolean
    isCustomDescription?: boolean
  }

  const prop = withDefaults(defineProps<Prop>(), {
    maxWidth: 500,
    title: 'Alert Title',
    description: 'Alert Description'
  })

  const confirmationStore = useConfirmationStore()

  const image = computed(() => new URL(`../../assets/images/${prop.image}.webp`, import.meta.url).href)

  // isCustomTitle/isCustomDescription opt in to raw HTML (e.g. bold a book title inline in the
  // confirmation text) — sanitize before v-html since these strings can be built from
  // user-entered data (book/author/customer names) elsewhere in the app.
  const sanitizedTitle = computed(() => DOMPurify.sanitize(prop.title))
  const sanitizedDescription = computed(() => DOMPurify.sanitize(prop.description ?? ''))

  function confirm () {
    confirmationStore.confirm()
  }
  function close () {
    confirmationStore.close()
  }
</script>

<style lang="scss" scoped>
</style>
