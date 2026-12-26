import { constants, closeSync, fstatSync, lstatSync, openSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { protectSecret } from '../logger/redact'
import { hkdfSync } from 'node:crypto'

export function stateDir() { return resolve(process.env.RAID_STATE_DIR || '/app/state') }
const files = { master: 'master-key', code: 'setup-code', db: 'db/db-password', redis: 'redis/redis-password' } as const
export function secretFile(kind: keyof typeof files) {
  const parent = stateDir()
  const directory = lstatSync(parent)
  if (!directory.isDirectory() || (directory.mode & 0o077)) throw new Error('Invalid application state directory')
  const file = join(parent, files[kind])
  if (kind === 'db' || kind === 'redis') {
    const dir = lstatSync(join(parent, kind))
    if (!dir.isDirectory() || (dir.mode & 0o077)) throw new Error('Invalid credential directory')
  }
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const info = fstatSync(fd)
    if (!info.isFile() || (info.mode & 0o077) || info.size < 16 || info.size > 256)
      throw new Error('Invalid credential file')
    const value = readFileSync(fd, 'utf8').trimEnd()
    if (kind === 'master' || kind === 'code') {
      if (!/^[a-f0-9]{64}$/.test(value)) throw new Error('Invalid application key')
    } else if (!/^[A-Za-z0-9_!@#$%^&*+=.,:;?-]{16,128}$/.test(value)) throw new Error('Invalid service credential')
    protectSecret(value)
    return value
  } finally { closeSync(fd) }
}
export function deriveKey(purpose: 'session' | 'setup-session' | 'secrets') {
  return Buffer.from(hkdfSync('sha256', Buffer.from(secretFile('master'), 'hex'),
    Buffer.from('MMO Raid Tracker / 5.1'), Buffer.from(purpose), 32))
}
