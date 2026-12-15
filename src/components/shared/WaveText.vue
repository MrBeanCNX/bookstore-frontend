<template>
  <p class="wave-text">
    <span v-for="(char, index) in chars" :key="index" :style="{ '--index': index }">{{ char }}</span>
  </p>
</template>

<script lang="ts" setup>
  interface Prop {
    text:   string
    time?:  string
    delay?: string
  }

  const prop = withDefaults(defineProps<Prop>(), {
    time: '1.5s',
    delay: '0.05s'
  })

  const chars = computed(() => prop.text.split(''))
</script>

<style lang="scss" scoped>
.wave-text span {
  display: inline-block;
  animation: wave v-bind(time) infinite;
  animation-delay: calc(var(--index) * v-bind('prop.delay'));
}
@keyframes wave {
  0%, 100% { transform: translateY(0); }
  20% { transform: translateY(-12px); }
  40% { transform: translateY(0); }
}
</style>
