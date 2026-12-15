<template>
  <v-container class="d-flex justify-center align-center h-100">
    <v-card width="340" rounded="xl">
      <v-card-title class="text-headline-medium font-weight-bold text-center pt-8 px-4 pb-4">{{ t('LOGIN_TITLE') }}</v-card-title>
      <v-card-text class="pb-8">
        <v-form ref="v-form" @submit.prevent="login">
          <v-row gap="16">
            <v-col cols="12">
              <v-label for="email">{{ t('LOGIN_EMAIL') }}</v-label>
              <v-text-field
                v-model="form.email"
                id="email"
                :rules="rule.email"
                type="email"
                variant="outlined"
                density="compact"
                hide-details="auto"
                rounded
              />
            </v-col>
            <v-col cols="12">
              <v-label for="password">{{ t('LOGIN_PASSWORD') }}</v-label>
              <v-text-field
                v-model="form.password"
                id="password"
                :rules="rule.password"
                type="password"
                variant="outlined"
                density="compact"
                hide-details="auto"
                rounded
              />
            </v-col>
            <v-col cols="12">
              <v-btn :loading="loading" color="primary" type="submit" rounded block>{{ t('LOGIN_SUBMIT') }}</v-btn>
            </v-col>
          </v-row>
        </v-form>
      </v-card-text>
    </v-card>
  </v-container>
</template>

<script lang="ts" setup>
  import { handleError } from '@/api/handler'

  const { t } = useI18n()
  const router = useRouter()
  const route = useRoute()
  const authStore = useAuthStore()
  const formRef = useTemplateRef('v-form')

  const form = ref({
    email: '',
    password: ''
  })
  const loading = shallowRef(false)
  const rule = computed(() => {
    return {
      email: [
        (v: string) => !!v || t('LOGIN_EMAIL_REQUIRED'),
        (v: string) => /.+@.+\..+/.test(v) || t('LOGIN_EMAIL_INVALID')
      ],
      password: [
        (v: string) => !!v || t('LOGIN_PASSWORD_REQUIRED')
      ]
    }
  })

  async function login () {
    const { valid } = await formRef.value!.validate()
    if (!valid) return

    loading.value = true
    try {
      await authStore.login({
        email: form.value.email,
        password: form.value.password
      })
      router.push(resolveRedirect(route.query.redirect))
    } catch (error) {
      handleError(error, { showSnackbar: true, method: 'login' })
    } finally {
      loading.value = false
    }
  }
</script>

<style lang="scss" scoped>
</style>
