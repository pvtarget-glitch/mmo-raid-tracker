import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { deriveKey } from './state'

export interface Secrets {
  discordToken: string
  clientSecret: string
  telegramToken?: string
  telegramChatId?: string
}
const aad = Buffer.from('mmo-raid-tracker/setup-config/v1')
export function sealSecrets(value: Secrets) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveKey('secrets'), iv)
  cipher.setAAD(aad)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return JSON.stringify({ v: 1, iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex'), ciphertext: ciphertext.toString('base64') })
}
export function unsealSecrets(value: string): Secrets {
  try {
    const data = JSON.parse(value)
    if (data.v !== 1 || !/^[a-f0-9]{24}$/.test(data.iv) || !/^[a-f0-9]{32}$/.test(data.tag) ||
        typeof data.ciphertext !== 'string' || data.ciphertext.length > 16384) throw new Error()
    const decipher = createDecipheriv('aes-256-gcm', deriveKey('secrets'), Buffer.from(data.iv, 'hex'))
    decipher.setAAD(aad)
    decipher.setAuthTag(Buffer.from(data.tag, 'hex'))
    const s = JSON.parse(Buffer.concat([decipher.update(Buffer.from(data.ciphertext, 'base64')), decipher.final()]).toString('utf8'))
    if (typeof s.discordToken !== 'string' || typeof s.clientSecret !== 'string' ||
      (s.telegramToken !== undefined && typeof s.telegramToken !== 'string') ||
      (s.telegramChatId !== undefined && typeof s.telegramChatId !== 'string')) throw new Error()
    return s
  } catch { throw new Error('Setup configuration could not be decrypted; restore the matching master key') }
}
