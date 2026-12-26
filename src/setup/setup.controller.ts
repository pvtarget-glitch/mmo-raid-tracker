import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, ForbiddenException } from '@nestjs/common'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Request, Response } from 'express'
import { cookieValue } from '../api/auth/session.service'
import { hostMatches, parsePublicOrigin, publicOriginOverride, requestOrigin } from '../api/auth/origin'
import { RedisCacheService } from '../cache/redis-cache.service'
import { SetupConfigService } from './setup-config.service'
import { deriveKey, secretFile } from './state'
import { verifyBot, verifyClient, verifyTelegram } from './verify'

const COOKIE = 'raid_setup'
const TTL = 15 * 60
const snowflake = /^\d{16,20}$/
function object(input: unknown, fields: string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !fields.includes(k))) throw new BadRequestException('Invalid setup fields')
  return input as Record<string, unknown>
}
function string(v: unknown, regex: RegExp, field: string) {
  if (typeof v !== 'string' || !regex.test(v)) throw new BadRequestException('Invalid ' + field)
  return v
}
const botToken = (v: unknown) => string(v, /^[A-Za-z0-9_.-]{30,256}$/, 'Discord bot token')
const applicationId = (v: unknown) => string(v, snowflake, 'Discord application ID')
const clientSecret = (v: unknown) => string(v, /^[A-Za-z0-9_-]{20,256}$/, 'Discord client secret')
const tgToken = (v: unknown) => string(v, /^\d{5,20}:[A-Za-z0-9_-]{20,128}$/, 'Telegram token')
const tgChat = (v: unknown) => string(v, /^-?\d{1,20}$/, 'Telegram chat ID')
function owners(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 20 || value.some(v => typeof v !== 'string' || !snowflake.test(v)))
    throw new BadRequestException('Invalid owner IDs')
  return [...new Set(value)]
}

@Controller('api/setup')
export class SetupController {
  constructor(private readonly setup: SetupConfigService, private readonly cache: RedisCacheService) {}
  private key(token: string) {
    return 'setup:auth:' + createHmac('sha256', deriveKey('setup-session')).update(token).digest('hex')
  }
  private token(req: Request) {
    const token = cookieValue(req, COOKIE)
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new UnauthorizedException('Setup authorization expired')
    return token
  }
  private address(req: Request) {
    const address = requestOrigin(req.headers.origin)
    const override = publicOriginOverride()
    // Browser Fetch Metadata prevents cross-origin form/fetch bootstrap; an untrusted
    // non-browser request still needs the one-time 256-bit host code.
    if (!address || req.headers['sec-fetch-site'] !== 'same-origin' ||
        (override && address.origin !== override.origin)) throw new ForbiddenException('Invalid request origin')
    return address
  }
  private async authorize(req: Request, requireConfirmed = true) {
    const address = this.address(req)
    const key = this.key(this.token(req))
    const raw = await this.cache.getAuthSession(key)
    let session: { origin: string; confirmed: boolean }
    try {
      session = JSON.parse(raw || '')
      if (typeof session.origin !== 'string' || typeof session.confirmed !== 'boolean') throw new Error()
    } catch { throw new UnauthorizedException('Setup authorization expired') }
    if (session.origin !== address.origin) throw new ForbiddenException('Setup session belongs to another origin')
    if (requireConfirmed && !session.confirmed) throw new BadRequestException('Confirm the public address first')
    return { key, raw: raw!, session, address }
  }
  private options(origin: string) {
    return { httpOnly: true, sameSite: 'strict' as const, secure: parsePublicOrigin(origin).secure, path: '/api/setup' }
  }
  @Get('status')
  async status() { return this.setup.publicStatus() }
  @Post('verify-host')
  @HttpCode(200)
  async host(@Body() input: unknown, @Req() req: Request, @Res({passthrough: true}) res: Response) {
    await this.setup.assertOpen()
    const address = this.address(req)
    const body = object(input, ['code'])
    const valid = typeof body.code === 'string' && /^[a-f0-9]{64}$/.test(body.code)
    const code = valid ? Buffer.from(body.code as string, 'hex') : Buffer.alloc(32)
    let correct = false
    try { correct = timingSafeEqual(code, Buffer.from(secretFile('code'), 'hex')) } catch {}
    if (!valid || !correct) throw new UnauthorizedException('Invalid setup code')
    const previous = cookieValue(req, COOKIE)
    if (previous && /^[A-Za-z0-9_-]{43}$/.test(previous)) await this.cache.deleteAuthSession(this.key(previous))
    const token = randomBytes(32).toString('base64url')
    await this.cache.setAuthSession(this.key(token), JSON.stringify({origin:address.origin,confirmed:false}), TTL)
    res.cookie(COOKIE, token, { ...this.options(address.origin), maxAge: TTL * 1000 })
    return { verified: true, expiresIn: TTL }
  }
  @Post('verify-origin')
  @HttpCode(200)
  async origin(@Body() input: unknown, @Req() req: Request) {
    await this.setup.assertOpen()
    const auth = await this.authorize(req, false)
    let proposed
    try { proposed = parsePublicOrigin(object(input, ['publicOrigin']).publicOrigin) }
    catch { throw new BadRequestException('Invalid public origin') }
    const override = publicOriginOverride()
    if (override && override.origin !== proposed.origin) throw new BadRequestException('Public address is fixed by PUBLIC_ORIGIN')
    if (proposed.origin !== auth.address.origin) {
      // No server-side request to the proposed origin; no transfer token, cookie or
      // credentials in a redirect. The user must reopen there and prove the code again.
      return { confirmed:false,publicOrigin:proposed.origin,callbackUrl:null,requiresNavigation:true }
    }
    if (!hostMatches(auth.address, req.headers.host)) throw new BadRequestException('Reverse proxy must preserve the public Host header')
    if (!auth.session.confirmed) {
      const updated = await this.cache.updateAuthSession(auth.key, auth.raw, JSON.stringify({origin:proposed.origin,confirmed:true}))
      if (!updated) await this.authorize(req)
    }
    await this.setup.assertOpen()
    return { confirmed:true,publicOrigin:proposed.origin,callbackUrl:proposed.redirect,requiresNavigation:false }
  }
  @Post('verify-bot')
  @HttpCode(200)
  async bot(@Body() input: unknown, @Req() req: Request) {
    await this.setup.assertOpen()
    await this.authorize(req)
    const result = await verifyBot(botToken(object(input, ['token']).token))
    await this.setup.assertOpen()
    return result
  }
  @Post('verify-telegram')
  @HttpCode(200)
  async telegram(@Body() input: unknown, @Req() req: Request) {
    await this.setup.assertOpen()
    await this.authorize(req)
    const body = object(input, ['token','chatId','sendTest'])
    if (body.sendTest !== undefined && typeof body.sendTest !== 'boolean') throw new BadRequestException('Invalid test option')
    const result = await verifyTelegram(tgToken(body.token), tgChat(body.chatId), body.sendTest === true)
    await this.setup.assertOpen()
    return result
  }
  @Post('complete')
  @HttpCode(200)
  async complete(@Body() input: unknown, @Req() req: Request, @Res({passthrough: true}) res: Response) {
    await this.setup.assertOpen()
    const auth = await this.authorize(req)
    if (!hostMatches(auth.address, req.headers.host)) throw new BadRequestException('Reverse proxy must preserve the public Host header')
    const body = object(input, ['discordToken','clientId','clientSecret','ownerIds','telegramToken','telegramChatId'])
    const discordToken = botToken(body.discordToken)
    const clientId = applicationId(body.clientId)
    const secret = clientSecret(body.clientSecret)
    const ownerIds = owners(body.ownerIds)
    const telegramToken = body.telegramToken === undefined ? undefined : tgToken(body.telegramToken)
    const telegramChatId = body.telegramChatId === undefined ? undefined : tgChat(body.telegramChatId)
    if (!!telegramToken !== !!telegramChatId) throw new BadRequestException('Telegram token and chat ID must be provided together')
    // Verify credentials and privileged intents outside the row lock. Repeat on complete, not just at the earlier UI steps.
    const result = await verifyBot(discordToken)
    if (result.clientId !== clientId) throw new BadRequestException('Discord application ID does not match the bot')
    if (!result.intents.members || !result.intents.messages) throw new BadRequestException('Enable required Discord privileged intents')
    await verifyClient(clientId, secret)
    if (telegramToken && telegramChatId) await verifyTelegram(telegramToken, telegramChatId)
    await this.setup.complete(clientId, ownerIds, { discordToken, clientSecret: secret, telegramToken, telegramChatId }, auth.address.origin, async () => { await this.authorize(req) })
    const key = this.key(this.token(req))
    await this.cache.deleteAuthSession(key).catch(() => undefined)
    res.clearCookie(COOKIE, this.options(auth.address.origin))
    return { isCompleted: true }
  }
}
