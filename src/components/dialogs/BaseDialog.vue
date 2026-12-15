<template>
  <v-dialog
    v-model="dialog"
    :height="prop.height"
    :min-width="prop.minWidth"
    :min-height="prop.minHeight"
    :max-width="prop.maxWidth"
    :max-height="prop.maxHeight"
    :persistent="prop.persistent"
    :activator="prop.activator"
  >
    <v-card :class="prop.contentClass" :color="prop.color" :rounded="prop.rounded">
      <slot name="default">
        <slot v-if="!prop.hideHeader" name="header">
          <v-card-item class="pt-6 pb-0">
            <v-card-title :class="prop.titleClass ? prop.titleClass : 'd-flex justify-center align-center text-primary'">
              <slot name="prepend-title" />
              <slot name="title">
                <p class="text-grey-darken-1 text-subtitle-1 font-weight-bold text-md-h6 mb-0">{{ prop.name }}</p>
                <slot v-if="!prop.hideTitleAction" name="title-action">
                  <v-btn
                    :aria-label="t('A11Y_CLOSE')"
                    :elevation="prop.closeButtonElevation"
                    :size="prop.closeButtonSize"
                    :color="prop.closeButtonColor"
                    class="text-grey-darken-1 mt-6 mr-4"
                    position="absolute"
                    location="top right"
                    icon
                    @click="close"
                  >
                    <v-icon :size="prop.closeButtonIconSize" :color="prop.closeButtonIconColor"> mdi-close </v-icon>
                  </v-btn>
                </slot>
              </slot>
            </v-card-title>
            <slot name="subtitle">
              <v-card-subtitle v-if="prop.subtitle" :class="prop.subtitleClass ?? ''">{{ prop.subtitle }}</v-card-subtitle>
            </slot>
          </v-card-item>
        </slot>
        <slot name="content">
          <v-card-text :class="prop.bodyClass ?? 'pa-3 pa-md-6'">
            <slot name="body" />
          </v-card-text>
        </slot>
        <slot name="footer">
          <v-card-actions v-if="!prop.hideActions" :class="prop.actionsClass ? prop.actionsClass : 'justify-center px-6 pt-0 pb-6'">
            <slot name="actions">
              <v-btn
                v-if="!prop.hideCancelBtn"
                :rounded="prop.roundedBtn"
                :height="prop.heightBtn"
                :width="prop.widthBtn"
                :size="prop.sizeBtn"
                class="text-subtitle-1"
                color="primary"
                variant="outlined"
                @click="close"
              >
                <span>{{ nameCancelButton }}</span>
              </v-btn>
              <v-btn
                v-if="!prop.hideConfirmBtn"
                :rounded="prop.roundedBtn"
                :height="prop.heightBtn"
                :width="prop.widthBtn"
                :size="prop.sizeBtn"
                :disabled="prop.disabledConfirmBtn"
                :color="!prop.disabledConfirmBtn ? 'primary' : ''"
                :loading="prop.loadingBtn"
                class="text-subtitle-1"
                variant="flat"
                @click="confirm"
              >
                <template #loader>
                  <v-progress-circular color="white" width="2.5" indeterminate />
                </template>
                <span :class="{ 'text-shades-white': !prop.disabledConfirmBtn }">{{ nameConfirmButton }}</span>
              </v-btn>
            </slot>
          </v-card-actions>
        </slot>
      </slot>
    </v-card>
  </v-dialog>
</template>

<script lang="ts" setup>
  import { type ComponentPublicInstance } from 'vue'

  interface Prop {
    name?:                 string
    subtitle?:             string
    minWidth?:             string | number
    minHeight?:            string | number
    maxWidth?:             string | number
    maxHeight?:            string | number
    height?:               string | number
    persistent?:           boolean
    color?:                string
    nameConfirmButton?:    string
    nameCancelButton?:     string
    rounded?:              string | number
    closeButtonElevation?: number | string
    closeButtonSize?:      number | string
    closeButtonColor?:     string
    closeButtonIconSize?:  number | string
    closeButtonIconColor?: string
    bodyClass?:            string
    titleClass?:           string
    subtitleClass?:        string
    actionsClass?:         string
    contentClass?:         string
    roundedBtn?:           string
    heightBtn?:            string | number
    widthBtn?:             string | number
    disabledConfirmBtn?:   boolean
    sizeBtn?:              string
    loadingBtn?:           boolean
    hideActions?:          boolean
    hideTitleAction?:      boolean
    hideHeader?:           boolean
    hideCancelBtn?:        boolean
    hideConfirmBtn?:       boolean
    activator?:            Element | (string & {}) | 'parent' | ComponentPublicInstance
  }
  interface Emit {
    confirm: [params: void]
    close:   [params: void]
  }

  const prop = withDefaults(defineProps<Prop>(), {
    name: 'Base Dialog',
    maxWidth: '400',
    maxHeight: '600',
    color: 'white',
    rounded: 'xl',
    closeButtonColor: 'white',
    roundedBtn: 'md',
    disabledConfirmBtn: false,
    persistent: false,
    hideActions: false,
    hideTitleAction: false,
    hideHeader: false,
    closeButtonSize: 32,
    closeButtonElevation: 0,
    heightBtn: 44,
    widthBtn: 140
  })
  const emit = defineEmits<Emit>()
  const dialog = defineModel<boolean>({ default: false })

  const { t } = useI18n()

  const nameConfirmButton = computed(() => prop.nameConfirmButton || t('CONFIRM'))
  const nameCancelButton = computed(() => prop.nameCancelButton || t('CANCEL'))

  function confirm () {
    emit('confirm')
  }
  function close () {
    emit('close')
  }

  defineExpose({ confirm, close })
</script>

<style lang="scss" scoped>
</style>
