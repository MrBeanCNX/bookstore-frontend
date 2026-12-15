import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, resetBody } from '@/test/mount'
import EntityCard from '../EntityCard.vue'
import AuthorCard from '../AuthorCard.vue'
import type { Author } from '@/api/modules/authors/authors.types'

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  resetBody()
})

describe('EntityCard', () => {
  it('renders title and subtitle, defaulting to the book icon', () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice', subtitle: 'alice@example.com' } })

    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('alice@example.com')
    expect(wrapper.find('.mdi-book-open-page-variant').exists()).toBe(true)
  })

  it('uses a custom icon and omits an empty subtitle', () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice', icon: 'mdi-account' } })

    expect(wrapper.find('.mdi-account').exists()).toBe(true)
    expect(wrapper.find('.v-card-subtitle').exists()).toBe(false)
  })

  it('shows a skeleton while loading and no title', () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice', loading: true } })

    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Alice')
  })

  it('renders the default slot inside the card body only when provided', () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice' } })
    expect(wrapper.find('.v-card-text').exists()).toBe(false)
    wrapper.unmount()

    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice' }, slots: { default: '<span class="extra">More</span>' } })
    expect(wrapper.find('.v-card-text .extra').exists()).toBe(true)
  })

  it('shows admin buttons only for admins and emits edit / delete', async () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice' } })
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
    wrapper.unmount()

    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice', admin: true } })
    await wrapper.find('.mdi-pencil').element.closest('button')!.click()
    await wrapper.find('.mdi-delete').element.closest('button')!.click()

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('lets the actions slot replace the admin buttons', () => {
    wrapper = mountWithPlugins(EntityCard, { props: { title: 'Alice' }, slots: { actions: '<button class="custom">X</button>' } })

    expect(wrapper.find('.custom').exists()).toBe(true)
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
  })
})

describe('AuthorCard', () => {
  const author: Author = {
    id: 'a1',
    name: 'David Kim',
    email: 'david@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }

  it('shows the author name and email with the author icon', () => {
    wrapper = mountWithPlugins(AuthorCard, { props: { author } })

    expect(wrapper.text()).toContain('David Kim')
    expect(wrapper.text()).toContain('david@example.com')
    expect(wrapper.find('.mdi-account-edit').exists()).toBe(true)
  })

  it('renders a skeleton while loading', () => {
    wrapper = mountWithPlugins(AuthorCard, { props: { loading: true } })

    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
  })

  it('hides action buttons for non-admins', () => {
    wrapper = mountWithPlugins(AuthorCard, { props: { author } })

    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
    expect(wrapper.find('.mdi-delete').exists()).toBe(false)
  })

  it('emits edit / delete for admins', async () => {
    wrapper = mountWithPlugins(AuthorCard, { props: { author, admin: true } })

    await wrapper.find('.mdi-pencil').element.closest('button')!.click()
    await wrapper.find('.mdi-delete').element.closest('button')!.click()

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })
})
