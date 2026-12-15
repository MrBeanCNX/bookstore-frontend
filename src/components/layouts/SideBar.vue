<template>
  <v-navigation-drawer v-model="model" :color="prop.color" :elevation="prop.elevation" :location="prop.location" :permanent="prop.permanent" :rail="prop.rail" :width="prop.width">
    <template v-if="prop.user" #prepend>
      <v-list-item :prepend-avatar="prop.user.avatar" :subtitle="prop.user.subtitle" :title="prop.user.name" lines="two" />
      <v-divider />
    </template>

    <v-list density="compact" nav>
      <v-list-item v-for="item in prop.items" :key="item.value" :prepend-icon="item.icon" :title="item.title" :to="item.to" :value="item.value" />
    </v-list>
  </v-navigation-drawer>
</template>

<script lang="ts" setup>
  export interface SideBarNavItem {
    title: string
    icon?: string
    to?: string | import('vue-router').RouteLocationAsPathGeneric | import('vue-router').RouteLocationAsRelativeGeneric | undefined
    value: string
  }
  export interface SideBarUser {
    name: string
    subtitle?: string
    avatar?: string
  }
  interface Prop {
    items?: SideBarNavItem[]
    user?: SideBarUser
    permanent?: boolean
    color?: string
    elevation?: string | number
    width?: string | number
    rail?: boolean
    location?: 'top' | 'end' | 'bottom' | 'start' | 'left' | 'right'
  }

  const prop = withDefaults(defineProps<Prop>(), {
    items: () => [],
    user: undefined,
    permanent: true,
    color: undefined,
    elevation: undefined,
    width: undefined,
    rail: false,
    location: 'start'
  })

  const model = defineModel<boolean>({ default: true })
</script>

<style lang="scss" scoped>
</style>
