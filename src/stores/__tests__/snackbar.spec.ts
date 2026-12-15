import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSnackbarStore } from '../snackbar'

describe('useSnackbarStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts closed', () => {
    expect(useSnackbarStore().snackbar).toBe(false)
  })

  it('calling() opens with the message and success defaults', () => {
    const store = useSnackbarStore()
    store.calling('Saved')

    expect(store).toMatchObject({
      snackbar: true,
      message: 'Saved',
      type: 'success',
      color: 'white',
      timeout: 2000,
      location: 'top',
      variant: 'elevated',
      width: 'auto',
      height: 'auto',
      rounded: 'xl',
      isIcon: false
    })
    expect(store.image).toBeUndefined()
  })

  it('applies the given options', () => {
    const store = useSnackbarStore()
    store.calling('Oops', { type: 'error', timeout: 5000, location: 'bottom', isIcon: true, image: 'x' })

    expect(store).toMatchObject({ type: 'error', timeout: 5000, location: 'bottom', isIcon: true, image: 'x' })
  })

  // ค่าจากการเรียกครั้งก่อนต้องไม่รั่วไปครั้งถัดไป (ระบุไว้ในคอมเมนต์ของ store)
  it('resets every field to its default on the next call (no leaking options)', () => {
    const store = useSnackbarStore()
    store.calling('first', { type: 'error', timeout: 9999, isIcon: true, image: 'x', color: 'red' })
    store.calling('second')

    expect(store).toMatchObject({ message: 'second', type: 'success', timeout: 2000, isIcon: false, color: 'white' })
    expect(store.image).toBeUndefined()
  })

  it('close() hides it but keeps the message for the exit animation', () => {
    const store = useSnackbarStore()
    store.calling('Saved')
    store.close()

    expect(store.snackbar).toBe(false)
    expect(store.message).toBe('Saved')
  })

  // App.vue ผูก <alert-snackbar> ด้วย v-bind="bindings" ก้อนเดียว — ต้องตามค่าล่าสุดของ state ทุก prop
  it('bindings mirrors every prop of the snackbar and follows calling()', () => {
    const store = useSnackbarStore()
    store.calling('Saved', { type: 'error', timeout: 500, isIcon: true })

    expect(store.bindings).toEqual({
      color: 'white',
      height: 'auto',
      image: undefined,
      isIcon: true,
      location: 'top',
      message: 'Saved',
      rounded: 'xl',
      timeout: 500,
      type: 'error',
      variant: 'elevated',
      width: 'auto'
    })
  })
})
