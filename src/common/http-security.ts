import { INestApplication } from '@nestjs/common'
import { Request, Response, NextFunction } from 'express'
import { publicOrigin } from '../api/auth/origin'
import { legacyBundledImage } from './profile'

interface Bucket { start: number; count: number }
const WINDOW = 60000
const MAX_BUCKETS = 4096
export function applyHttpSecurity(app: INestApplication, env: NodeJS.ProcessEnv = process.env) {
  const { origin, secure } = publicOrigin(env)
  const buckets = new Map<string, Bucket>()
  app.getHttpAdapter().getInstance().disable('x-powered-by')
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; font-src 'self' data:; worker-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    if ((req.method === 'GET' || req.method === 'HEAD') && legacyBundledImage(req.path))
      return res.redirect(302, '/images/placeholder.svg')
    if (req.path.toLowerCase().startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store')
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin !== origin)
        return res.status(403).json({ message: 'Invalid request origin' })
      if (req.method !== 'OPTIONS' && req.path !== '/api/ready') {
        // Do not trust a client-supplied X-Forwarded-For header. A reverse proxy should also rate-limit per real IP.
        const auth = req.path === '/api/auth/login' || req.path === '/api/auth/callback'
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
  app.enableCors({ origin, credentials: true })
}
