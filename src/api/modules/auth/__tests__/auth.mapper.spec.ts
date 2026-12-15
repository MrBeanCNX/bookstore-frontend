import { describe, it, expect } from 'vitest'
import { toAuthSessionModel } from '../auth.mapper'
import type { AuthSessionDto } from '../auth.types'

describe('toAuthSessionModel', () => {
  it('renames profile -> user and keeps the access token', () => {
    const dto = {
      accessToken: 'token-123',
      profile: { id: 'u1', name: 'Bean', email: 'b@example.com', role: 'admin' }
    } as AuthSessionDto

    expect(toAuthSessionModel(dto)).toEqual({ user: dto.profile, accessToken: 'token-123' })
  })

  it('does not leak the old "profile" key', () => {
    const result = toAuthSessionModel({ accessToken: 't', profile: { id: 'u1' } } as AuthSessionDto)
    expect(result).not.toHaveProperty('profile')
  })
})
