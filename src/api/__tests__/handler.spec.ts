// handleError / handleCall — จุดรวม error ของ api layer: เลือก message ตาม locale, log, snackbar, throw
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, CanceledError } from 'axios'
import i18n from '@/plugins/i18n'
import { useSnackbarStore } from '@/stores/snackbar'
import { handleCall, handleError } from '../handler'

function axiosError (data?: { messageTh?: string, messageEn?: string }, message = 'Request failed') {
  return new AxiosError(message, 'ERR_BAD_REQUEST', undefined, undefined, { data } as never)
}

describe('handler', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    setActivePinia(createPinia())
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    i18n.global.locale.value = 'en'
  })
  afterEach(() => {
    i18n.global.locale.value = 'th'
    vi.restoreAllMocks()
  })

  describe('handleError message extraction', () => {
    it('uses messageEn / messageTh from the axios response by locale', () => {
      const error = axiosError({ messageEn: 'Not found', messageTh: 'ไม่พบข้อมูล' })

      expect(handleError(error)).toBe('Not found')
      i18n.global.locale.value = 'th'
      expect(handleError(error)).toBe('ไม่พบข้อมูล')
    })

    it('falls back to messageEn, then to the axios message', () => {
      i18n.global.locale.value = 'th'
      expect(handleError(axiosError({ messageEn: 'Only English' }))).toBe('Only English')
      expect(handleError(axiosError(undefined, 'Network Error'))).toBe('Network Error')
    })

    it('handles plain Errors and non-Error values', () => {
      expect(handleError(new Error('boom'))).toBe('boom')
      expect(handleError('just a string')).toBe('just a string')
      expect(handleError(undefined)).toBe('undefined')
    })
  })

  describe('handleError side effects', () => {
    it('logs axios errors with the method tag and other errors generically', () => {
      handleError(axiosError({ messageEn: 'x' }), { method: 'getBooks' })
      expect(consoleError).toHaveBeenLastCalledWith('API error from getBooks', 'Request failed', { messageEn: 'x' })

      handleError(new Error('boom'))
      expect(consoleError).toHaveBeenLastCalledWith('An error occurred', 'boom')
    })

    it('does not touch the snackbar unless asked', () => {
      handleError(new Error('boom'))
      expect(useSnackbarStore().snackbar).toBe(false)
    })

    it('shows an error snackbar with the prefix and allows overrides', () => {
      handleError(new Error('boom'), { showSnackbar: true, prefixMessage: 'Load failed:', snackbar: { timeout: 5000 } })

      const snackbar = useSnackbarStore()
      expect(snackbar.snackbar).toBe(true)
      expect(snackbar.message).toBe('Load failed: boom')
      expect(snackbar.type).toBe('error')
      expect(snackbar.timeout).toBe(5000)
    })

    it('rethrows the original error when throwError is set', () => {
      const error = new Error('boom')
      expect(() => handleError(error, { throwError: true })).toThrow(error)
    })
  })

  describe('handleCall', () => {
    it('returns the result on success', async () => {
      await expect(handleCall('getBooks', async () => 42)).resolves.toBe(42)
    })

    it('logs with the method name and rethrows the same error without a snackbar', async () => {
      const error = axiosError({ messageEn: 'x' })

      await expect(handleCall('createBook', () => Promise.reject(error))).rejects.toBe(error)
      expect(consoleError).toHaveBeenCalledWith('API error from createBook', expect.anything(), expect.anything())
      expect(useSnackbarStore().snackbar).toBe(false)
    })
  })

  // request ที่ composable ยกเลิกเอง (AbortController) ไม่ใช่ error จริง — ไม่ log ไม่โชว์ snackbar
  // แต่ยัง throw ต่อให้ตัวเรียกรู้ว่าถูก cancel
  describe('canceled requests', () => {
    it('does not log or show a snackbar, but still rethrows', () => {
      const canceled = new CanceledError('canceled')

      expect(() => handleError(canceled, { showSnackbar: true, throwError: true })).toThrow(canceled)
      expect(consoleError).not.toHaveBeenCalled()
      expect(useSnackbarStore().snackbar).toBe(false)
    })

    it('handleCall rethrows a canceled request without logging', async () => {
      const canceled = new CanceledError('canceled')

      await expect(handleCall('getBooks', () => Promise.reject(canceled))).rejects.toBe(canceled)
      expect(consoleError).not.toHaveBeenCalled()
    })
  })
})
