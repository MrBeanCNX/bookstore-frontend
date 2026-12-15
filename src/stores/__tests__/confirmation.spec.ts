// confirmation store คือ Promise<boolean> ที่ resolve ตามการกระทำของผู้ใช้ — เทสต์เน้นว่า Promise
// ต้องไม่ค้างตลอดกาลในทุกเส้นทาง (confirm / close / timeout / เรียกซ้อน)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useConfirmationStore } from '../confirmation'

const message = { name: 'delete-book-1', title: 'Delete?', description: 'Really?', image: 'confirmation-delete' }

describe('useConfirmationStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  it('opens the dialog with the given content', () => {
    const store = useConfirmationStore()
    store.calling(message, { nameConfirmBtn: 'Yes', width: 400, isCustomTitle: true })

    expect(store).toMatchObject({
      alert: true,
      name: 'delete-book-1',
      title: 'Delete?',
      description: 'Really?',
      image: 'confirmation-delete',
      nameConfirmBtn: 'Yes',
      width: 400,
      isCustomTitle: true,
      isCustomDescription: false,
      timeout: 0
    })
  })

  it('resolves true on confirm() and hides the dialog', async () => {
    const store = useConfirmationStore()
    const result = store.calling(message)
    store.confirm()

    await expect(result).resolves.toBe(true)
    expect(store.alert).toBe(false)
  })

  it('resolves false on close()', async () => {
    const store = useConfirmationStore()
    const result = store.calling(message)
    store.close()

    await expect(result).resolves.toBe(false)
    expect(store.alert).toBe(false)
  })

  it('keeps the content for 150ms so the close animation does not flash empty, then clears it', async () => {
    const store = useConfirmationStore()
    const result = store.calling(message, { width: 400 })
    store.confirm()
    await result

    vi.advanceTimersByTime(149)
    expect(store.title).toBe('Delete?')

    vi.advanceTimersByTime(1)
    expect(store).toMatchObject({ title: '', name: '', image: '', width: undefined, isCustomTitle: false })
  })

  it('auto-closes as false after the timeout option', async () => {
    const store = useConfirmationStore()
    const result = store.calling(message, { timeout: 3000 })

    vi.advanceTimersByTime(3000)

    await expect(result).resolves.toBe(false)
    expect(store.alert).toBe(false)
  })

  it('a manual confirm cancels the pending auto-close timer', async () => {
    const store = useConfirmationStore()
    const first = store.calling(message, { timeout: 3000 })
    store.confirm()
    await first

    const second = store.calling({ ...message, title: 'Second' })
    vi.advanceTimersByTime(3000)

    // dialog ที่สองต้องไม่ถูก timer ของอันแรกปิดทิ้ง
    expect(store.alert).toBe(true)
    store.confirm()
    await expect(second).resolves.toBe(true)
  })

  it('settles an earlier pending call as false when called again', async () => {
    const store = useConfirmationStore()
    const first = store.calling(message)
    const second = store.calling({ ...message, title: 'Second' })

    await expect(first).resolves.toBe(false)
    expect(store.title).toBe('Second')

    store.confirm()
    await expect(second).resolves.toBe(true)
  })

  it('a new call right after close is not wiped by the previous scheduled clear', async () => {
    const store = useConfirmationStore()
    const first = store.calling(message)
    store.close()
    await first

    store.calling({ ...message, title: 'Again' })
    vi.advanceTimersByTime(500)

    expect(store.alert).toBe(true)
    expect(store.title).toBe('Again')
  })

  it('confirm()/close() with nothing pending is a safe no-op', () => {
    const store = useConfirmationStore()
    expect(() => { store.confirm(); store.close() }).not.toThrow()
  })

  // App.vue ผูก <confirmation-dialog> ด้วย v-bind="bindings" ก้อนเดียว
  it('bindings mirrors the dialog props from calling()', () => {
    const store = useConfirmationStore()
    store.calling({ name: 'del', title: 'Delete?', image: 'trash', description: 'sure' }, { width: 400, isCustomTitle: true })

    expect(store.bindings).toMatchObject({
      name: 'del',
      title: 'Delete?',
      image: 'trash',
      description: 'sure',
      width: 400,
      isCustomTitle: true,
      isCustomDescription: false
    })
  })
})
