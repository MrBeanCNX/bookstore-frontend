<template>
  <BaseDialog v-model="dialog" :name="t('PROFILE_EDIT_TITLE')" :loading-btn="prop.loading" max-width="480" @confirm="onConfirm" @close="onClose">
    <template #body>
      <v-form ref="formRef">
        <v-row>
          <v-col cols="12">
            <v-label for="profile-name">
              <span class="mr-1">{{ t('CUSTOMERS_FIELD_NAME') }}</span>
              <span class="text-error"> * </span>
            </v-label>
            <v-text-field v-model="form.name" id="profile-name" :rules="rule.name" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>
          <v-col cols="12">
            <v-label for="profile-phone">{{ t('CUSTOMERS_FIELD_PHONE') }}</v-label>
            <v-text-field v-model="form.phoneNumber" id="profile-phone" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>
        </v-row>
      </v-form>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
  import type { Customer } from '@/api/modules/customers/customers.types'

  interface Prop {
    profile?: Customer | null
    loading?: boolean
  }
  interface Emit {
    save: [payload: { name: string, phoneNumber?: string }]
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()
  const dialog = defineModel<boolean>({ default: false })

  const { t } = useI18n()
  const formRef = useTemplateRef('formRef')

  const form = ref({
    name: '',
    phoneNumber: ''
  })

  const rule = computed(() => ({
    name: [(v: string) => !!v || t('CUSTOMERS_FIELD_NAME_REQUIRED')]
  }))

  async function onConfirm () {
    const { valid } = await formRef.value!.validate()
    if (!valid) return

    emit('save', {
      name: form.value.name,
      phoneNumber: form.value.phoneNumber || undefined
    })
  }
  function onClose () {
    dialog.value = false
  }

  watch(dialog, isOpen => {
    if (!isOpen) return
    form.value = {
      name: prop.profile?.name ?? '',
      phoneNumber: prop.profile?.phoneNumber ?? ''
    }
  })
</script>

<style lang="scss" scoped>
</style>
