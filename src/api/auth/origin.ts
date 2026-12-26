import { deriveKey } from '../../setup/state'
/** A single validated public origin; HTTP is allowed only on loopback. */
export function publicOrigin(env: NodeJS.ProcessEnv = process.env) {
  try {
    const port = env.API_PORT || '3000'
    if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error()
    const url = new URL(env.PUBLIC_ORIGIN || 'http://localhost:' + port)
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      !['https:', 'http:'].includes(url.protocol)) throw new Error()
    const host = url.hostname.replace(/^\[|\]$/g, '')
    if (url.protocol === 'http:' && !['localhost','127.0.0.1','::1'].includes(host)) throw new Error()
    return { origin: url.origin, secure: url.protocol === 'https:', redirect: url.origin + '/api/auth/callback' }
  } catch { throw new Error('Invalid PUBLIC_ORIGIN or API_PORT') }
}
export function sessionSecret() { return deriveKey('session') }
