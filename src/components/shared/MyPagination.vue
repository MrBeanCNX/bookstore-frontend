<template>
  <v-pagination v-model="page" :length="prop.totalPages" :total-visible="prop.totalVisible" density="comfortable" rounded="circle" />
</template>

<script lang="ts" setup>
  interface Prop {
    totalPages: number
    totalVisible?: number
  }

  const prop = withDefaults(defineProps<Prop>(), {
    totalVisible: 5
  })

  const page = defineModel<number>({ default: 1 })
</script>

<style lang="scss" scoped>
</style>
