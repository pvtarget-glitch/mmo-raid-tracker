import { INestApplication } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'
import { configuredPublicOrigin, hostMatches, publicOriginOverride, requestOrigin } from '../api/auth/origin'
import { SetupConfigService } from '../setup/setup-config.service'
import { legacyBundledImage } from './profile'

interface Bucket { start: number; count: number }
const WINDOW = 60000
const MAX_BUCKETS = 4096
export function applyHttpSecurity(app: INestApplication, env: NodeJS.ProcessEnv = process.env) {
  const setupConfig = app.get(SetupConfigService)
  const fixedAddress = () => setupConfig.completed ? configuredPublicOrigin(env) : publicOriginOverride(env)
  const buckets = new Map<string, Bucket>()
  app.getHttpAdapter().getInstance().disable('x-powered-by')
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; font-src 'self' data:; worker-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
    const fixed = fixedAddress()
    if (fixed?.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    if ((req.method === 'GET' || req.method === 'HEAD') && legacyBundledImage(req.path))
      return res.redirect(302, '/images/placeholder.svg')
    if (req.path.toLowerCase().startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store')
      const path = req.path.toLowerCase()
      const mutation = !['GET','HEAD','OPTIONS'].includes(req.method)
      const setupMutation = mutation && path.startsWith('/api/setup/')
      const claimed = req.headers.origin
      const statusRead = ['GET','HEAD'].includes(req.method) && ['/api/setup/status','/api/ready'].includes(path.replace(/\/$/, ''))
      // Never derive an origin from Host, X-Forwarded-Host, Forwarded or Referer.
      // Unconfigured first boot allows only same-origin JSON setup mutations;
      // the controller additionally verifies or requires the origin-bound host-code session.
      const bootstrap = setupMutation && !setupConfig.completed && !fixed
      const valid = requestOrigin(claimed)
      if (setupMutation && (req.method !== 'POST' || req.headers['sec-fetch-site'] !== 'same-origin' ||
          req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json' || !valid))
        return res.status(403).json({ message: 'Invalid request origin' })
      if ((mutation && !bootstrap && (!fixed || claimed !== fixed.origin)) ||
          (!statusRead && claimed && fixed && claimed !== fixed.origin) ||
          (req.method === 'OPTIONS' && claimed && (!fixed || claimed !== fixed.origin)))
        return res.status(403).json({ message: 'Invalid request origin' })
      // Status and health remain reachable on a mismatched host so the UI can guide the operator.
      // All other completed API routes require the known Host, including browser GET/OAuth navigation.
      if (setupConfig.completed && fixed && !['/api/setup/status','/api/ready'].includes(path.replace(/\/$/, '')) &&
          !hostMatches(fixed, req.headers.host))
        return res.status(421).json({ message: 'Open the configured public address and preserve Host at the reverse proxy' })
      if (req.method !== 'OPTIONS' && req.path !== '/api/ready') {
        // Do not trust a client-supplied X-Forwarded-For header. A reverse proxy should also rate-limit per real IP.
        const auth = ['/api/auth/login','/api/auth/callback'].includes(path.replace(/\/$/, ''))
        const setupHost = req.path.toLowerCase().replace(/\/$/, '') === '/api/setup/verify-host'
        const setup = req.path.toLowerCase().startsWith('/api/setup/') && req.method !== 'GET'
        const image = req.method === 'POST' && /\/bosses\/[^/]+\/image$/.test(req.path)
        const key = (setupHost ? 'setup-host:' : setup ? 'setup:' : auth ? 'auth:' : image ? 'image:' : 'api:') + (req.socket.remoteAddress || 'unknown')
        const max = setupHost ? 8 : setup ? 30 : auth ? 30 : image ? 30 : 600
        const now = Date.now()
        let bucket = buckets.get(key)
        if (!bucket || now - bucket.start >= WINDOW) {
          if (!bucket && buckets.size >= MAX_BUCKETS) {
            for (const [k,v] of buckets) if (now - v.start >= WINDOW) buckets.delete(k)
            if (buckets.size >= MAX_BUCKETS) {
              res.setHeader('Retry-After', '60')
              return res.status(429).json({ message: 'Too many requests' })
            }
          }
          bucket = { start: now, count: 0 }
          buckets.set(key, bucket)
        }
        if (++bucket.count > max) {
          res.setHeader('Retry-After', String(Math.max(1, Math.ceil((WINDOW - (now - bucket.start)) / 1000))))
          return res.status(429).json({ message: 'Too many requests' })
        }
      }
    }
    next()
  })
  app.enableCors({ origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => callback(null, !!origin && origin === fixedAddress()?.origin), credentials: true })
}
