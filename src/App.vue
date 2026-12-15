<template>
  <v-app>
    <RouterView />
  </v-app>
  <AlertSnackbar v-model="snackbarStore.snackbar" v-bind="snackbarStore.bindings" />
  <ConfirmationDialog v-bind="confirmationStore.bindings" />
</template>

<script lang="ts" setup>
  const snackbarStore = useSnackbarStore()
  const confirmationStore = useConfirmationStore()
</script>

<style lang="scss" scoped>
</style>
