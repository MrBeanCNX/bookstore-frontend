<template>
  <v-app-bar :color="prop.color" :density="prop.density" :elevation="prop.elevation" :flat="prop.flat" :order="prop.order" class="border-b">
    <template #prepend>
      <v-app-bar-nav-icon :aria-label="t('A11Y_TOGGLE_MENU')" @click="toggleSideBar" />
    </template>

    <v-app-bar-title v-if="prop.title">{{ prop.title }}</v-app-bar-title>

    <template v-if="prop.profile" #append>
      <v-menu v-model="menuOpen" :close-on-content-click="false" offset="12">
        <template #activator="{ props: menuProps }">
          <v-list class="mr-2" rounded="lg">
            <v-list-item :prepend-avatar="prop.profile.avatar || ''" :title="prop.profile.name" :subtitle="prop.profile.email">
              <template #append>
                <v-btn v-bind="menuProps" :aria-label="t('A11Y_ACCOUNT_MENU')" icon="mdi-menu-down" size="small" variant="text" />
              </template>
            </v-list-item>
          </v-list>
        </template>

        <v-list min-width="230" rounded="lg" density="compact">
          <v-list-item :title="t('TOP_BAR_EDIT_PROFILE')" prepend-icon="mdi-account-cog" @click="editProfile" />

          <v-list-item :title="t('TOP_BAR_LANGUAGE')" prepend-icon="mdi-translate">
            <template #append>
              <v-btn-toggle :model-value="currentLocale" density="compact" mandatory divided @update:model-value="changeLocale">
                <v-btn value="th" size="x-small"> TH </v-btn>
                <v-btn value="en" size="x-small"> EN </v-btn>
              </v-btn-toggle>
            </template>
          </v-list-item>

          <v-list-item :title="t('TOP_BAR_THEME')" prepend-icon="mdi-theme-light-dark">
            <template #append>
              <v-btn-toggle :model-value="currentTheme" density="compact" mandatory divided @update:model-value="changeTheme">
                <v-btn :aria-label="t('A11Y_THEME_LIGHT')" value="light" size="x-small">
                  <v-icon> mdi-weather-sunny </v-icon>
                </v-btn>
                <v-btn :aria-label="t('A11Y_THEME_DARK')" value="dark" size="x-small">
                  <v-icon> mdi-weather-night </v-icon>
                </v-btn>
              </v-btn-toggle>
            </template>
          </v-list-item>

          <v-divider />

          <v-list-item :title="t('TOP_BAR_LOGOUT')" class="text-error" prepend-icon="mdi-logout" @click="logout" />
        </v-list>
      </v-menu>
    </template>
  </v-app-bar>
</template>

<script lang="ts" setup>
  import type { Customer } from '@/api/modules/customers/customers.types'
  import { useLocale } from 'vuetify'
  import i18n from '@/plugins/i18n'

  interface Prop {
    profile: Customer | null
    title?: string
    color?: string
    density?: 'default' | 'prominent' | 'comfortable' | 'compact'
    elevation?: string | number
    flat?: boolean
    order?: string | number
  }
  interface Emit {
    editProfile: []
    logout: []
  }

  const prop = withDefaults(defineProps<Prop>(), {
    title: undefined,
    color: undefined,
    density: 'default',
    elevation: undefined,
    flat: true,
    order: 1
  })
  const emit = defineEmits<Emit>()
  const drawer = defineModel<boolean>({ default: false })

  const { t } = useI18n()
  const vuetifyLocale = useLocale()
  const preferences = usePreferencesStore()

  const menuOpen = shallowRef(false)
  const currentLocale = computed(() => i18n.global.locale.value)
  const currentTheme = computed(() => preferences.theme)

  function toggleSideBar () {
    drawer.value = !drawer.value
  }
  function editProfile () {
    menuOpen.value = false
    emit('editProfile')
  }
  function changeLocale (value: 'en' | 'th') {
    i18n.global.locale.value = value
    vuetifyLocale.current.value = value
  }
  function changeTheme (value: string) {
    preferences.setTheme(value)
  }
  function logout () {
    menuOpen.value = false
    emit('logout')
  }
</script>

<style lang="scss" scoped>
</style>
