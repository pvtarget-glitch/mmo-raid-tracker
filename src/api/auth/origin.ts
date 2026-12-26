import { deriveKey } from '../../setup/state'

export interface PublicAddress { origin: string; secure: boolean; redirect: string }
/** Parse only an origin, never an arbitrary URL or raw HTTP/proxy Host header. */
export function parsePublicOrigin(value: unknown): PublicAddress {
  try {
    if (typeof value !== 'string' || value.length > 512 ||
        !/^https?:\/\/[^/?#\\@%\s\u0000-\u001f\u007f<>"'`]+\/?$/i.test(value) ||
        /:\/?$/.test(value)) throw new Error()
    const url = new URL(value)
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
        (url.protocol !== 'https:' && url.protocol !== 'http:') || url.port === '0') throw new Error()
    const host = url.hostname.replace(/^\[|\]$/g, '')
    if (!host || host.endsWith('.') || (!host.includes(':') &&
        host.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))) throw new Error()
    if (url.protocol === 'http:') {
      // Do not accept alternate numeric spellings of loopback, LAN IP addresses or external HTTP.
      if (!['localhost','127.0.0.1','::1'].includes(host) ||
          !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?\/?$/i.test(value)) throw new Error()
    }
    return { origin: url.origin, secure: url.protocol === 'https:', redirect: url.origin + '/api/auth/callback' }
  } catch { throw new Error('Invalid public origin') }
}

/** An explicit emergency override only. Empty is intentionally unset. */
export function publicOriginOverride(env: NodeJS.ProcessEnv = process.env): PublicAddress | undefined {
  return env.PUBLIC_ORIGIN ? parsePublicOrigin(env.PUBLIC_ORIGIN) : undefined
}
/** The fallback used by v5.1.0; only used for migrations or pre-setup helper defaults. */
export function legacyPublicOrigin(env: NodeJS.ProcessEnv = process.env) {
  const port = env.API_PORT || '3000'
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('Invalid API_PORT')
  return publicOriginOverride(env) ?? parsePublicOrigin('http://localhost:' + port)
}
let storedOrigin: PublicAddress | undefined
/** Only called by SetupConfigService after loading or committing a validated DB record. */
export function setPersistedOrigin(value?: string) {
  storedOrigin = value === undefined ? undefined : parsePublicOrigin(value)
}
export function configuredPublicOrigin(env: NodeJS.ProcessEnv = process.env): PublicAddress | undefined {
  return publicOriginOverride(env) ?? storedOrigin
}
export function publicOrigin(env?: NodeJS.ProcessEnv): PublicAddress {
  // Explicit env arguments are used for independent tests/migrations, not runtime state.
  return env ? legacyPublicOrigin(env) : configuredPublicOrigin() ?? legacyPublicOrigin()
}
export function requestOrigin(value: unknown) {
  try {
    const parsed = parsePublicOrigin(value)
    return value === parsed.origin ? parsed : undefined
  } catch { return undefined }
}
/** Use Host only as an equality check against a known address, never to choose it. */
export function hostMatches(address: PublicAddress, host: unknown) {
  if (typeof host !== 'string' || /[\s/?#\\@%]/.test(host)) return false
  try { return parsePublicOrigin((address.secure ? 'https://' : 'http://') + host).origin === address.origin }
  catch { return false }
}
export function sessionSecret() { return deriveKey('session') }
