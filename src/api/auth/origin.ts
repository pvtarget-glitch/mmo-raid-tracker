/** Validate the public origin once, and use only that origin for cookies and redirects. */
export function publicOrigin(env: NodeJS.ProcessEnv = process.env) {
  const parse = (key: string) => {
    try {
      const url = new URL(env[key] || '')
      if (url.username || url.password || url.search || url.hash ||
          !['https:', 'http:'].includes(url.protocol)) throw new Error()
      const host = url.hostname.replace(/^\[|\]$/g, '')
      if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error()
      return url
    } catch { throw new Error('Invalid public URL: ' + key) }
  }
  const cors = parse('CORS_ORIGIN'), front = parse('FRONTEND_URL'), redirect = parse('DISCORD_REDIRECT_URI')
  if (cors.pathname !== '/' || front.pathname !== '/' || redirect.pathname !== '/api/auth/callback' ||
      cors.origin !== front.origin || redirect.origin !== front.origin)
    throw new Error('CORS_ORIGIN, FRONTEND_URL and DISCORD_REDIRECT_URI must use the same origin; callback path must be /api/auth/callback')
  return { origin: front.origin, secure: front.protocol === 'https:', redirect: redirect.href }
}
export function sessionSecret(env: NodeJS.ProcessEnv = process.env) {
  const secret = env.SESSION_SECRET || env.JWT_SECRET
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET (or legacy JWT_SECRET) must be at least 32 characters')
  return secret
}
