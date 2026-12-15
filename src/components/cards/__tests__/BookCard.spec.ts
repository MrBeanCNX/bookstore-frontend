import { describe, it, expect, afterEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountWithPlugins, resetBody } from '@/test/mount'
import type { BookModel } from '@/api/modules/books/books.types'
import BookCard from '../BookCard.vue'

const book = {
  id: 'book-1',
  title: 'Clean Code',
  price: 1250.5,
  stock: 3,
  detail: 'A handbook of agile software craftsmanship',
  image: null,
  authorId: 'author-1'
} as BookModel

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  resetBody()
})

describe('BookCard', () => {
  it('shows title, formatted price, stock label and detail', () => {
    wrapper = mountWithPlugins(BookCard, { props: { book } })

    expect(wrapper.text()).toContain('Clean Code')
    expect(wrapper.text()).toContain('฿1,250.5')
    expect(wrapper.text()).toContain('In Stock')
    expect(wrapper.text()).toContain('3 in stock')
    expect(wrapper.text()).toContain('A handbook of agile software craftsmanship')
  })

  it('marks an in-stock book with the success icon and an out-of-stock one with the error icon', () => {
    wrapper = mountWithPlugins(BookCard, { props: { book } })
    expect(wrapper.find('.mdi-check-circle').exists()).toBe(true)
    wrapper.unmount()

    wrapper = mountWithPlugins(BookCard, { props: { book: { ...book, stock: 0 } } })
    expect(wrapper.find('.mdi-close-circle').exists()).toBe(true)
    expect(wrapper.find('.mdi-check-circle').exists()).toBe(false)
    expect(wrapper.text()).toContain('Out of Stock')
  })

  it('omits the detail paragraph when the book has none', () => {
    wrapper = mountWithPlugins(BookCard, { props: { book: { ...book, detail: null } } })

    expect(wrapper.find('.book-card__detail').exists()).toBe(false)
  })

  it('renders a skeleton instead of content while loading', () => {
    wrapper = mountWithPlugins(BookCard, { props: { loading: true } })

    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Clean Code')
  })

  it('hides edit/delete buttons unless admin', () => {
    wrapper = mountWithPlugins(BookCard, { props: { book } })

    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
    expect(wrapper.find('.mdi-delete').exists()).toBe(false)
  })

  it('emits edit / delete from the admin buttons', async () => {
    wrapper = mountWithPlugins(BookCard, { props: { book, admin: true } })

    await wrapper.find('.mdi-pencil').element.closest('button')!.click()
    await wrapper.find('.mdi-delete').element.closest('button')!.click()

    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('stops click propagation so the admin buttons do not trigger the card click', async () => {
    let cardClicks = 0
    wrapper = mountWithPlugins(BookCard, { props: { book, admin: true }, attrs: { onClick: () => cardClicks++ } })

    await wrapper.find('.mdi-pencil').element.closest('button')!.click()
    expect(cardClicks).toBe(0)

    await wrapper.find('.v-card').trigger('click')
    expect(cardClicks).toBe(1)
  })

  it('replaces the admin buttons with the actions slot', () => {
    wrapper = mountWithPlugins(BookCard, {
      props: { book },
      slots: { actions: '<button class="custom-action">Add</button>' }
    })

    expect(wrapper.find('.custom-action').exists()).toBe(true)
    expect(wrapper.find('.mdi-pencil').exists()).toBe(false)
  })
})
