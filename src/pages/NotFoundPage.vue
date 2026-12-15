<template>
  <v-container class="d-flex flex-column justify-center align-center text-center h-100 ga-4">
    <v-icon icon="mdi-compass-off-outline" size="80" color="grey" />
    <p class="text-headline-large font-weight-bold mb-0">404</p>
    <p class="text-title-large mb-0">{{ t('NOT_FOUND_TITLE') }}</p>
    <p class="text-body-1 text-grey-darken-1 mb-0">{{ t('NOT_FOUND_DESC') }}</p>
    <v-btn color="primary" prepend-icon="mdi-home" rounded @click="onHomeClick">{{ t('NOT_FOUND_BACK_HOME') }}</v-btn>
  </v-container>
</template>

<script lang="ts" setup>
  const { t } = useI18n()
  const router = useRouter()

  // ยังไม่ login ก็กดได้ — guard จะเด้งไปหน้า login ให้เองถ้าจำเป็น
  function onHomeClick () {
    router.push({ name: 'HomePage' })
  }
</script>

<style lang="scss" scoped>
</style>
