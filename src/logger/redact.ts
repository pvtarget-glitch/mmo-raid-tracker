const protectedValues = new Set<string>()
export function protectSecret(value?: string) { if (value && value.length >= 6) protectedValues.add(value) }
const confidential = /(?:password|passwd|secret|token|authorization|cookie|oauth.?code|csrf|private.?key|api.?key)/i

/** Redact configured secrets and common credential-bearing strings before writing or forwarding logs. */
export function redactText(input: unknown, max = 4000): string {
  let text = typeof input === 'string' ? input : String(input ?? '')
  // Configuration may be loaded after module import; read environment at log time.
  for (const [k,v] of Object.entries(process.env)) {
    if (confidential.test(k) && v && v.length >= 6) text = text.split(v).join('[REDACTED]')
  }
  for (const value of protectedValues) text = text.split(value).join('[REDACTED]')
  text = text
    .replace(/(https?:\/\/api\.telegram\.org\/bot)[A-Za-z0-9_:\-]+/gi, '$1[REDACTED]')
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^\s/@:]+:)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/\b(Bearer|Bot|Basic)\s+[A-Za-z0-9_./+\-=]{12,}/gi, '$1 [REDACTED]')
    .replace(/\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/g, '[REDACTED]')
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, '[REDACTED]')
    .replace(/\b[A-Za-z0-9_-]{20,35}\.[A-Za-z0-9_-]{6,9}\.[A-Za-z0-9_-]{20,110}\b/g, '[REDACTED]')
    .replace(/([?&](?:code|state|token|secret|access_token|refresh_token|key|password)=)[^&\s"'<>]+/gi, '$1[REDACTED]')
    .replace(/((?:["']?(?:password|passwd|secret|token|authorization|cookie|session_secret|jwt_secret|client_secret|api_key)["']?)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}]+)/gi, '$1[REDACTED]')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, ' ')
  return text.slice(0, max)
}

export function redactValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') return redactText(value)
  if (value === null || typeof value === 'number' || typeof value === 'boolean' || value === undefined) return value
  if (value instanceof Error) return { message: redactText(value.message), stack: redactText(value.stack) }
  if (typeof value !== 'object') return redactText(value)
  if (depth >= 3 || seen.has(value as object)) return '[omitted]'
  seen.add(value as object)
  if (Array.isArray(value)) return value.slice(0, 25).map(v => redactValue(v, depth + 1, seen))
  const out: Record<string, unknown> = {}
  for (const [key,item] of Object.entries(value as Record<string,unknown>).slice(0, 40)) {
    if (['__proto__','prototype','constructor'].includes(key)) continue
    out[redactText(key, 150)] = confidential.test(key) ? '[REDACTED]' : redactValue(item, depth + 1, seen)
  }
  return out
}
