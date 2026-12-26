import { randomBytes, timingSafeEqual } from 'node:crypto'
import { Controller, Get, Post, Query, Res, Req, UseGuards, UnauthorizedException, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Request, Response } from 'express'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { SessionService, SessionIdentity, SESSION_COOKIE, SESSION_TTL_SECONDS, cookieValue } from '../auth/session.service'
import { publicOrigin } from '../auth/origin'

@Controller('api/auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name)
  constructor(private readonly cfg: ConfigService, private readonly sessions: SessionService) {}

  @Get('login')
  login(@Res() res: Response) {
    const origin = publicOrigin()
    const state = randomBytes(32).toString('hex')
    res.cookie('raid_oauth', state, {
      httpOnly: true, sameSite: 'lax', secure: origin.secure,
      path: '/api/auth/callback', maxAge: 600000,
    })
    const params = new URLSearchParams({
      state, client_id: this.cfg.getOrThrow('DISCORD_CLIENT_ID'),
      redirect_uri: origin.redirect, response_type: 'code', scope: 'identify guilds',
    })
    res.redirect('https://discord.com/api/oauth2/authorize?' + params)
  }

  @Get('callback')
  async callback(@Query('state') state: string, @Query('code') code: string, @Req() req: Request, @Res() res: Response) {
    const origin = publicOrigin(), cookie = cookieValue(req, 'raid_oauth')
    res.clearCookie('raid_oauth', { path: '/api/auth/callback', httpOnly: true, sameSite: 'lax', secure: origin.secure })
    if (typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state) ||
        !cookie || !/^[a-f0-9]{64}$/.test(cookie) ||
        !timingSafeEqual(Buffer.from(state, 'hex'), Buffer.from(cookie, 'hex')) ||
        typeof code !== 'string' || !code || code.length > 2048)
      throw new UnauthorizedException('OAuth state or code invalid')
    try {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.cfg.getOrThrow('DISCORD_CLIENT_ID'),
          client_secret: this.cfg.getOrThrow('DISCORD_CLIENT_SECRET'),
          grant_type: 'authorization_code', code, redirect_uri: origin.redirect,
        }),
      })
      if (!tokenRes.ok) throw new Error()
      const tokenData = await tokenRes.json() as { access_token?: string }
      if (!tokenData.access_token || typeof tokenData.access_token !== 'string') throw new Error()
      const accessToken = tokenData.access_token
      const options = () => ({ headers: { Authorization: 'Bearer ' + accessToken }, redirect: 'error' as const, signal: AbortSignal.timeout(10000) })
      const [userRes, guildsRes] = await Promise.all([
        fetch('https://discord.com/api/users/@me', options()),
        fetch('https://discord.com/api/users/@me/guilds', options()),
      ])
      if (!userRes.ok || !guildsRes.ok) throw new Error()
      const userData = await userRes.json() as any
      const guildsData = await guildsRes.json() as any
      if (!/^\d{16,20}$/.test(userData?.id) || typeof userData?.username !== 'string' || !Array.isArray(guildsData)) throw new Error()
      const guilds = guildsData.filter((g: any) => {
        if (!/^\d{16,20}$/.test(g?.id) || typeof g?.name !== 'string') return false
        try { return g.owner === true || (BigInt(g.permissions) & 8n) !== 0n } catch { return false }
      }).slice(0, 50).map((g: any) => ({
        id: g.id, name: g.name.slice(0, 128),
        icon: typeof g.icon === 'string' && /^[a-zA-Z0-9_]{1,128}$/.test(g.icon) ? g.icon : null,
        owner: g.owner === true, permissions: String(g.permissions ?? '0'),
      }))
      const ownerIds = this.cfg.get<string>('BOT_OWNER_IDS', '').split(',').map(s => s.trim()).filter(Boolean)
      // Rotate the old session on every login. No OAuth access token or session secret enters the frontend.
      await this.sessions.revoke(req)
      const session = await this.sessions.issue({
        sub: userData.id, username: userData.username.slice(0, 128),
        avatar: typeof userData.avatar === 'string' && /^[a-zA-Z0-9_]{1,128}$/.test(userData.avatar)
          ? 'https://cdn.discordapp.com/avatars/' + userData.id + '/' + userData.avatar + '.png' : null,
        isBotOwner: ownerIds.includes(userData.id), guilds,
      })
      res.cookie(SESSION_COOKIE, session.token, {
        httpOnly: true, sameSite: 'lax', secure: origin.secure, path: '/api',
        maxAge: SESSION_TTL_SECONDS * 1000,
      })
      res.redirect(origin.origin + '/#/auth/callback')
    } catch {
      this.logger.warn('OAuth2 callback failed')
      res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: origin.secure, path: '/api' })
      throw new UnauthorizedException('Authentication failed')
    }
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@Req() req: { user: SessionIdentity }) {
    const { sub, username, avatar, expiresAt } = req.user
    const isBotOwner = this.cfg.get<string>('BOT_OWNER_IDS', '').split(',').some(id => id.trim() === sub)
    return { sub, username, avatar, expiresAt, isBotOwner }
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.revoke(req)
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: publicOrigin().secure, path: '/api' })
    return { success: true }
  }
}
