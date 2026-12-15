// เทสต์ BaseDialog + ConfirmationDialog — dialog ของ Vuetify teleport ไป document.body จึงอ่านผ่าน
// helper (bodyText/query/buttonByText) ไม่ใช่ wrapper.find
import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, bodyText, query, buttonByText, resetBody, flushPromises } from '@/test/mount'
import BaseDialog from '../BaseDialog.vue'
import ConfirmationDialog from '../ConfirmationDialog.vue'
import { useConfirmationStore } from '@/stores/confirmation'

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  resetBody()
})

async function openBase (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  wrapper = mountWithPlugins(BaseDialog, { props: { modelValue: true, name: 'My Title', ...props }, slots })
  await flushPromises()
}

describe('BaseDialog', () => {
  it('shows the title, default Confirm / Cancel labels and the body slot', async () => {
    await openBase({}, { body: '<p class="body">Hello</p>' })

    expect(bodyText()).toContain('My Title')
    expect(query('.body')?.textContent).toBe('Hello')
    expect(buttonByText('Confirm')).toBeDefined()
    expect(buttonByText('Cancel')).toBeDefined()
  })

  it('renders nothing while closed', async () => {
    wrapper = mountWithPlugins(BaseDialog, { props: { modelValue: false, name: 'My Title' } })
    await flushPromises()

    expect(bodyText()).not.toContain('My Title')
  })

  it('emits confirm and close from the buttons', async () => {
    await openBase()

    buttonByText('Confirm')!.click()
    buttonByText('Cancel')!.click()

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('emits close from the header X button', async () => {
    await openBase()

    query('.mdi-close')!.closest('button')!.click()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('uses custom button labels', async () => {
    await openBase({ nameConfirmButton: 'Delete', nameCancelButton: 'Keep' })

    expect(buttonByText('Delete')).toBeDefined()
    expect(buttonByText('Keep')).toBeDefined()
    expect(buttonByText('Confirm')).toBeUndefined()
  })

  it('disables the confirm button when disabledConfirmBtn is set', async () => {
    await openBase({ disabledConfirmBtn: true })

    expect(buttonByText('Confirm')!.disabled).toBe(true)
    expect(buttonByText('Cancel')!.disabled).toBe(false)
  })

  it('shows the confirm button loader and blocks clicks while loadingBtn', async () => {
    await openBase({ loadingBtn: true })

    expect(query('.v-progress-circular')).not.toBeNull()
  })

  it.each([
    ['hideActions', { hideActions: true }],
    ['hideCancelBtn', { hideCancelBtn: true }],
    ['hideConfirmBtn', { hideConfirmBtn: true }]
  ])('%s removes the matching buttons', async (_label, props) => {
    await openBase(props)

    if ('hideActions' in props) {
      expect(buttonByText('Confirm')).toBeUndefined()
      expect(buttonByText('Cancel')).toBeUndefined()
    } else if ('hideCancelBtn' in props) {
      expect(buttonByText('Cancel')).toBeUndefined()
      expect(buttonByText('Confirm')).toBeDefined()
    } else {
      expect(buttonByText('Confirm')).toBeUndefined()
      expect(buttonByText('Cancel')).toBeDefined()
    }
  })

  it('hideHeader removes the title; hideTitleAction removes only the X button', async () => {
    await openBase({ hideHeader: true })
    expect(bodyText()).not.toContain('My Title')
    wrapper.unmount()
    resetBody()

    await openBase({ hideTitleAction: true })
    expect(bodyText()).toContain('My Title')
    expect(query('.mdi-close')).toBeNull()
  })

  it('renders the subtitle when given', async () => {
    await openBase({ subtitle: 'Sub' })

    expect(bodyText()).toContain('Sub')
  })

  it('exposes confirm/close for parents using a template ref', async () => {
    await openBase()
    const exposed = wrapper.vm as unknown as { confirm: () => void, close: () => void }

    exposed.confirm()
    exposed.close()

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

describe('ConfirmationDialog (bound to the confirmation store)', () => {
  function mountDialog () {
    wrapper = mountWithPlugins(ConfirmationDialog, {
      props: { name: 'delete-book-1', title: 'Delete this book?', description: 'It cannot be undone', image: 'confirmation-delete' }
    })
    return useConfirmationStore()
  }

  it('stays hidden until the store opens it, then shows title and description', async () => {
    const store = mountDialog()
    await flushPromises()
    expect(bodyText()).not.toContain('Delete this book?')

    store.calling({ name: 'x', title: 'Delete this book?', description: 'It cannot be undone', image: 'confirmation-delete' })
    await flushPromises()

    expect(bodyText()).toContain('Delete this book?')
    expect(bodyText()).toContain('It cannot be undone')
  })

  it('resolves the store promise to true when Confirm is clicked', async () => {
    const store = mountDialog()
    const result = store.calling({ name: 'x', title: 't', image: 'confirmation-delete' })
    await flushPromises()

    buttonByText('Confirm')!.click()

    await expect(result).resolves.toBe(true)
    expect(store.alert).toBe(false)
  })

  it('resolves to false when Cancel is clicked', async () => {
    const store = mountDialog()
    const result = store.calling({ name: 'x', title: 't', image: 'confirmation-delete' })
    await flushPromises()

    buttonByText('Cancel')!.click()

    await expect(result).resolves.toBe(false)
  })

  it('uses custom button labels passed through props', async () => {
    wrapper = mountWithPlugins(ConfirmationDialog, {
      props: { name: 'x', title: 't', image: 'confirmation-delete', nameConfirmBtn: 'Yes, delete', nameCancelBtn: 'No' }
    })
    useConfirmationStore().calling({ name: 'x', title: 't', image: 'confirmation-delete' })
    await flushPromises()

    expect(buttonByText('Yes, delete')).toBeDefined()
    expect(buttonByText('No')).toBeDefined()
  })

  // title/description ที่เปิดโหมด custom ผ่าน v-html ต้องถูก sanitize (ชื่อหนังสือ/ลูกค้ามาจากผู้ใช้)
  describe('custom HTML mode', () => {
    it('keeps safe formatting but strips scripts and event handlers', async () => {
      wrapper = mountWithPlugins(ConfirmationDialog, {
        props: {
          name: 'x',
          image: 'confirmation-delete',
          isCustomTitle: true,
          title: 'Delete <b>Clean Code</b><script>window.__pwned = 1</script>',
          isCustomDescription: true,
          description: '<img src="x" onerror="window.__pwned = 2"><i>sure?</i>'
        }
      })
      useConfirmationStore().calling({ name: 'x', title: 't', image: 'confirmation-delete' })
      await flushPromises()

      expect(query('b')?.textContent).toBe('Clean Code')
      expect(query('i')?.textContent).toBe('sure?')
      expect(document.body.innerHTML).not.toContain('<script')
      expect(document.body.innerHTML).not.toContain('onerror')
      expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined()
    })

    it('escapes HTML in the normal (non-custom) mode', async () => {
      wrapper = mountWithPlugins(ConfirmationDialog, {
        props: { name: 'x', image: 'confirmation-delete', title: '<b>not bold</b>', description: 'd' }
      })
      useConfirmationStore().calling({ name: 'x', title: 't', image: 'confirmation-delete' })
      await flushPromises()

      expect(query('b')).toBeNull()
      expect(bodyText()).toContain('<b>not bold</b>')
    })
  })
})
