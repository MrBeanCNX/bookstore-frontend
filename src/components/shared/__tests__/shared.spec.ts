// เทสต์ component กลางใน components/shared: MyPagination, AlertSnackbar, WaveText
import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, bodyText, query, resetBody, flushPromises } from '@/test/mount'
import MyPagination from '../MyPagination.vue'
import AlertSnackbar from '../AlertSnackbar.vue'
import WaveText from '../WaveText.vue'

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  resetBody()
})

describe('MyPagination', () => {
  const pageButtons = () => wrapper.findAll('.v-pagination__item').map(item => item.text())

  it('renders every page when the total fits within totalVisible', () => {
    wrapper = mountWithPlugins(MyPagination, { props: { modelValue: 1, totalPages: 3 } })

    expect(pageButtons()).toEqual(['1', '2', '3'])
  })

  it('collapses with an ellipsis for many pages (default totalVisible = 5)', () => {
    wrapper = mountWithPlugins(MyPagination, { props: { modelValue: 1, totalPages: 20 } })

    expect(wrapper.text()).toContain('...')
    expect(pageButtons()).toContain('1')
    expect(pageButtons()).toContain('20')
    expect(pageButtons().length).toBeLessThan(20)
  })

  it('emits update:modelValue when a page is clicked and marks the current page', async () => {
    wrapper = mountWithPlugins(MyPagination, { props: { modelValue: 1, totalPages: 3 } })

    const second = wrapper.findAll('.v-pagination__item').find(item => item.text() === '2')!
    await second.find('button').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2])
    expect(wrapper.findAll('.v-pagination__item--is-active').map(item => item.text())).toEqual(['2'])
  })
})

describe('AlertSnackbar', () => {
  it('shows the message when open', async () => {
    wrapper = mountWithPlugins(AlertSnackbar, { props: { modelValue: true, message: 'Saved!' } })
    await flushPromises()

    expect(bodyText()).toContain('Saved!')
  })

  it('shows nothing when closed', async () => {
    wrapper = mountWithPlugins(AlertSnackbar, { props: { modelValue: false, message: 'Saved!' } })
    await flushPromises()

    expect(bodyText()).not.toContain('Saved!')
  })

  it('colors the message by type and uses the matching icon in icon mode', async () => {
    wrapper = mountWithPlugins(AlertSnackbar, { props: { modelValue: true, message: 'Boom', type: 'error', isIcon: true } })
    await flushPromises()

    expect(query('p.text-error')?.textContent).toBe('Boom')
    expect(query('.mdi-alert-circle')).not.toBeNull()
  })

  it.each([
    ['success', 'mdi-check-circle'],
    ['error', 'mdi-alert-circle'],
    ['warning', 'mdi-alert'],
    ['info', 'mdi-information']
  ] as const)('maps type %s to icon %s', async (type, icon) => {
    wrapper = mountWithPlugins(AlertSnackbar, { props: { modelValue: true, message: 'x', type, isIcon: true } })
    await flushPromises()

    expect(query(`.${icon}`)).not.toBeNull()
  })

  it('shows an image instead of an icon by default', async () => {
    wrapper = mountWithPlugins(AlertSnackbar, { props: { modelValue: true, message: 'x' } })
    await flushPromises()

    expect(query('.v-img')).not.toBeNull()
    expect(query('.mdi-check-circle')).toBeNull()
  })
})

describe('WaveText', () => {
  it('renders one span per character with an incrementing --index', () => {
    wrapper = mountWithPlugins(WaveText, { props: { text: 'Hey' } })

    const spans = wrapper.findAll('span')
    expect(spans.map(span => span.text())).toEqual(['H', 'e', 'y'])
    expect(spans.map(span => (span.element as HTMLElement).style.getPropertyValue('--index'))).toEqual(['0', '1', '2'])
  })

  it('renders nothing for an empty string', () => {
    wrapper = mountWithPlugins(WaveText, { props: { text: '' } })

    expect(wrapper.findAll('span')).toHaveLength(0)
  })
})
