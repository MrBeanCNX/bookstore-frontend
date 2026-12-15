// เทสต์ App.vue: เปลือกที่ mount snackbar + confirmation dialog "ครั้งเดียว" แล้วผูกกับ store กลาง —
// ถ้า binding ใดหลุด toast/confirm ของทุกหน้าจะเงียบหายทั้งแอป
import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, bodyText, buttonByText, query, resetBody, flushPromises, t } from '@/test/mount'
import App from '../App.vue'
import { useSnackbarStore } from '@/stores/snackbar'
import { useConfirmationStore } from '@/stores/confirmation'

let wrapper: VueWrapper & { pinia: import('pinia').Pinia }

afterEach(() => {
  wrapper?.unmount()
  resetBody()
})

function mountApp () {
  wrapper = mountWithPlugins(App, { global: { stubs: { RouterView: { template: '<div class="router-view-stub" />' } } } }) as typeof wrapper
  return wrapper
}

describe('App', () => {
  it('renders a v-app hosting the router view', () => {
    mountApp()

    expect(wrapper.find('.v-application').exists()).toBe(true)
    expect(wrapper.find('.router-view-stub').exists()).toBe(true)
  })

  it('has no snackbar or dialog visible initially', async () => {
    mountApp()
    await flushPromises()

    expect(query('.v-snackbar')).toBeNull()
    expect(query('.v-dialog')).toBeNull()
  })

  describe('global snackbar', () => {
    it('shows the message when a page calls snackbarStore.calling()', async () => {
      mountApp()

      useSnackbarStore(wrapper.pinia).calling('Saved successfully', { type: 'success' })
      await flushPromises()

      expect(bodyText()).toContain('Saved successfully')
    })

    it('shows error toasts with the error style', async () => {
      mountApp()

      useSnackbarStore(wrapper.pinia).calling('Something broke', { type: 'error', isIcon: true })
      await flushPromises()

      expect(query('p.text-error')?.textContent).toBe('Something broke')
      expect(query('.mdi-alert-circle')).not.toBeNull()
    })

    it('hides again when the store closes it', async () => {
      mountApp()
      const store = useSnackbarStore(wrapper.pinia)

      store.calling('Hello')
      await flushPromises()
      store.close()
      await flushPromises()

      expect(wrapper.findComponent({ name: 'AlertSnackbar' }).props('modelValue')).toBe(false)
    })

    it('is rendered exactly once in the whole app', () => {
      mountApp()

      expect(wrapper.findAllComponents({ name: 'AlertSnackbar' })).toHaveLength(1)
    })
  })

  describe('global confirmation dialog', () => {
    const request = { name: 'delete-x', title: 'Delete this?', description: 'This cannot be undone', image: 'confirmation-delete' }

    it('shows the requested title and description', async () => {
      mountApp()

      useConfirmationStore(wrapper.pinia).calling(request)
      await flushPromises()

      expect(bodyText()).toContain('Delete this?')
      expect(bodyText()).toContain('This cannot be undone')
    })

    it('resolves true when the user confirms', async () => {
      mountApp()
      const result = useConfirmationStore(wrapper.pinia).calling(request)
      await flushPromises()

      buttonByText(t('CONFIRM'))!.click()

      await expect(result).resolves.toBe(true)
    })

    it('resolves false when the user cancels', async () => {
      mountApp()
      const result = useConfirmationStore(wrapper.pinia).calling(request)
      await flushPromises()

      buttonByText(t('CANCEL'))!.click()

      await expect(result).resolves.toBe(false)
    })

    it('uses custom button labels from the request options', async () => {
      mountApp()

      useConfirmationStore(wrapper.pinia).calling(request, { nameConfirmBtn: 'Yes, delete', nameCancelBtn: 'Keep it' })
      await flushPromises()

      expect(buttonByText('Yes, delete')).toBeDefined()
      expect(buttonByText('Keep it')).toBeDefined()
    })

    it('is rendered exactly once in the whole app', () => {
      mountApp()

      expect(wrapper.findAllComponents({ name: 'ConfirmationDialog' })).toHaveLength(1)
    })
  })
})
