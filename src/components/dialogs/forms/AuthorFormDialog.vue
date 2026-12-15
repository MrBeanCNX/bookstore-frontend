<template>
  <BaseDialog v-model="dialog" :name="prop.author ? t('AUTHORS_EDIT') : t('AUTHORS_ADD')" :loading-btn="prop.loading" max-width="480" @confirm="onConfirm" @close="onClose">
    <template #body>
      <v-form ref="formRef">
        <v-row>
          <v-col cols="12">
            <v-label for="author-name">{{ t('AUTHORS_FIELD_NAME') }}</v-label>
            <v-text-field v-model="form.name" id="author-name" :rules="rule.name" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>
          <v-col cols="12">
            <v-label for="author-email">{{ t('AUTHORS_FIELD_EMAIL') }}</v-label>
            <v-text-field
              v-model="form.email"
              id="author-email"
              :rules="rule.email"
              type="email"
              variant="outlined"
              density="compact"
              hide-details="auto"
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

  interface Prop {
    author?: Author | null
    loading?: boolean
  }
  interface Emit {
    save: [payload: { name: string, email: string }]
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()
  const dialog = defineModel<boolean>({ default: false })

  const { t } = useI18n()

  const formRef = useTemplateRef('formRef')
  const form = ref({ name: '', email: '' })

  const rule = computed(() => ({
    name: [(v: string) => !!v || t('AUTHORS_FIELD_NAME_REQUIRED')],
    email: [
      (v: string) => !!v || t('AUTHORS_FIELD_EMAIL_REQUIRED'),
      (v: string) => /.+@.+\..+/.test(v) || t('AUTHORS_FIELD_EMAIL_INVALID')
    ]
  }))

  async function onConfirm () {
    const { valid } = await formRef.value!.validate()
    if (!valid) return
    emit('save', { ...form.value })
  }
  function onClose () {
    dialog.value = false
  }

  watch(dialog, isOpen => {
    if (!isOpen) return
    form.value = prop.author ? { name: prop.author.name, email: prop.author.email } : { name: '', email: '' }
  })
</script>
