import { describe, it, expect, vi, afterEach } from 'vitest'
import { effectScope, ref } from 'vue'
import { useDebounce } from '../useDebounce'

describe('useDebounce', () => {
  afterEach(() => vi.useRealTimers())

  it('starts with the source value and updates only after the delay', async () => {
    vi.useFakeTimers()
    const source = ref('a')
    const debounced = useDebounce(source, 300)
    expect(debounced.value).toBe('a')

    source.value = 'ab'
    await vi.advanceTimersByTimeAsync(299)
    expect(debounced.value).toBe('a')

    await vi.advanceTimersByTimeAsync(1)
    expect(debounced.value).toBe('ab')
  })

  it('accepts a getter as the source', async () => {
    vi.useFakeTimers()
    const source = ref(1)
    const debounced = useDebounce(() => source.value * 2, 100)

    source.value = 5
    await vi.advanceTimersByTimeAsync(100)
    expect(debounced.value).toBe(10)
  })

  it('cancels the pending timer when the scope is disposed', async () => {
    vi.useFakeTimers()
    const source = ref('a')
    const scope = effectScope()
    const debounced = scope.run(() => useDebounce(source, 300))!

    source.value = 'b'
    await vi.advanceTimersByTimeAsync(0)
    scope.stop()
    await vi.advanceTimersByTimeAsync(500)

    expect(debounced.value).toBe('a')
  })
})
