import { Injectable, UnauthorizedException } from '@nestjs/common'
import { createHmac, randomBytes } from 'node:crypto'
import { Request } from 'express'
import { RedisCacheService } from '../../cache/redis-cache.service'
import { publicOrigin, sessionSecret } from './origin'

export const SESSION_COOKIE = 'raid_session'
export const SESSION_TTL_SECONDS = 8 * 60 * 60
export interface SessionIdentity {
  sub: string
  username: string
  avatar: string | null
  isBotOwner: boolean
  guilds: {
    id: string
    name: string
    icon: string | null
    owner: boolean
    permissions: string | number
  }[]
  expiresAt: number
}

/** Reject conflicting cookie values; never trust a token in URL, JS storage or Authorization. */
export function cookieValue(req: Request, name: string) {
  const values = (req.headers.cookie || '').split(';').map(v => v.trim())
    .filter(v => v.startsWith(name + '='))
  return values.length === 1 ? values[0].slice(name.length + 1) : undefined
}

@Injectable()
export class SessionService {
  private readonly secret = sessionSecret()

  constructor(private readonly cache: RedisCacheService) {}

  private key(token: string) {
    return 'auth:session:v2:' + createHmac('sha256', this.secret).update(publicOrigin().origin + '\0' + token).digest('hex')
  }
  token(req: Request) {
    const value = cookieValue(req, SESSION_COOKIE)
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined
  }

  async issue(identity: Omit<SessionIdentity, 'expiresAt'>) {
    const token = randomBytes(32).toString('base64url')
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
    const session = { ...identity, expiresAt }
    await this.cache.setAuthSession(this.key(token), JSON.stringify(session), SESSION_TTL_SECONDS)
    return { token, expiresAt }
  }

  async read(req: Request): Promise<SessionIdentity> {
    const token = this.token(req)
    if (!token) throw new UnauthorizedException('Sign-in required')
    const data = await this.cache.getAuthSession(this.key(token))
    if (!data) throw new UnauthorizedException('Session expired')
    try {
      const s: SessionIdentity = JSON.parse(data)
      if (typeof s.sub !== 'string' || typeof s.username !== 'string' || !Array.isArray(s.guilds) ||
          !Number.isSafeInteger(s.expiresAt) || s.expiresAt <= Math.floor(Date.now() / 1000))
        throw new Error()
      return s
    } catch { throw new UnauthorizedException('Session expired') }
  }

  async revoke(req: Request) {
    const token = this.token(req)
    if (token) await this.cache.deleteAuthSession(this.key(token))
  }
}
