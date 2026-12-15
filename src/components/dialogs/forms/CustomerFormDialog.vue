<template>
  <BaseDialog v-model="dialog" :name="prop.customer ? t('CUSTOMERS_EDIT') : t('CUSTOMERS_ADD')" :loading-btn="prop.loading" max-width="480" @confirm="onConfirm" @close="onClose">
    <template #body>
      <v-form ref="formRef">
        <v-row>
          <v-col cols="12">
            <v-label for="customer-name">{{ t('CUSTOMERS_FIELD_NAME') }}</v-label>
            <v-text-field v-model="form.name" id="customer-name" :rules="rule.name" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>

          <template v-if="!prop.customer">
            <v-col cols="12">
              <v-label for="customer-email">{{ t('CUSTOMERS_FIELD_EMAIL') }}</v-label>
              <v-text-field
                v-model="form.email"
                id="customer-email"
                :rules="rule.email"
                type="email"
                variant="outlined"
                density="compact"
                hide-details="auto"
                rounded
              />
            </v-col>
            <v-col cols="12">
              <v-label for="customer-password">{{ t('CUSTOMERS_FIELD_PASSWORD') }}</v-label>
              <v-text-field
                v-model="form.password"
                id="customer-password"
                :rules="rule.password"
                type="password"
                variant="outlined"
                density="compact"
                hide-details="auto"
                rounded
              />
            </v-col>
            <v-col cols="12">
              <v-label for="customer-role">{{ t('CUSTOMERS_FIELD_ROLE') }}</v-label>
              <v-select v-model="form.role" id="customer-role" :items="roleOptions" variant="outlined" density="compact" hide-details="auto" rounded />
            </v-col>
          </template>

          <v-col cols="12">
            <v-label for="customer-phone">{{ t('CUSTOMERS_FIELD_PHONE') }}</v-label>
            <v-text-field v-model="form.phoneNumber" id="customer-phone" variant="outlined" density="compact" hide-details="auto" rounded />
          </v-col>
        </v-row>
      </v-form>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
  import type { Customer } from '@/api/modules/customers/customers.types'

  interface Prop {
    customer?: Customer | null
    loading?: boolean
  }
  interface Emit {
    save: [payload: { name: string, email: string, password: string, phoneNumber?: string, role: 'customer' | 'admin' } | { name: string, phoneNumber?: string }]
  }

  const prop = defineProps<Prop>()
  const emit = defineEmits<Emit>()
  const dialog = defineModel<boolean>({ default: false })

  const { t } = useI18n()

  const formRef = useTemplateRef('formRef')
  const form = ref({ name: '', email: '', password: '', phoneNumber: '', role: 'customer' as 'customer' | 'admin' })

  const roleOptions = computed(() => [
    { title: t('CUSTOMERS_ROLE_CUSTOMER'), value: 'customer' },
    { title: t('CUSTOMERS_ROLE_ADMIN'), value: 'admin' }
  ])

  const rule = computed(() => ({
    name: [(v: string) => !!v || t('CUSTOMERS_FIELD_NAME_REQUIRED')],
    email: [
      (v: string) => !!v || t('CUSTOMERS_FIELD_EMAIL_REQUIRED'),
      (v: string) => /.+@.+\..+/.test(v) || t('CUSTOMERS_FIELD_EMAIL_INVALID')
    ],
    password: [
      (v: string) => !!v || t('CUSTOMERS_FIELD_PASSWORD_REQUIRED'),
      (v: string) => v.length >= 8 || t('CUSTOMERS_FIELD_PASSWORD_INVALID')
    ]
  }))

  async function onConfirm () {
    const { valid } = await formRef.value!.validate()
    if (!valid) return

    if (prop.customer) {
      emit('save', { name: form.value.name, phoneNumber: form.value.phoneNumber || undefined })
    } else {
      emit('save', {
        name: form.value.name,
        email: form.value.email,
        password: form.value.password,
        phoneNumber: form.value.phoneNumber || undefined,
        role: form.value.role
      })
    }
  }

  function onClose () {
    dialog.value = false
  }

  watch(dialog, isOpen => {
    if (!isOpen) return
    form.value = prop.customer
      ? { name: prop.customer.name, email: '', password: '', phoneNumber: prop.customer.phoneNumber ?? '', role: prop.customer.role }
      : { name: '', email: '', password: '', phoneNumber: '', role: 'customer' }
  })
</script>
