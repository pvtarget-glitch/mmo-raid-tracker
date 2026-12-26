import { BadRequestException } from '@nestjs/common'
import { Attachment } from 'discord.js'
import { randomUUID } from 'crypto'
import { lstat, mkdir, open, writeFile } from 'fs/promises'
import { constants, lstatSync } from 'fs'
import { join, resolve } from 'path'
const sharp: typeof import('sharp').default = require('sharp').default ?? require('sharp')
import ipaddr = require('ipaddr.js')

export const limit = 2 * 1024 * 1024
const formats = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const guildId = /^\d{16,20}$/
const uploadPattern = /^\/uploads\/bosses\/(\d{16,20})\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:png|jpeg|webp|gif))$/
const legacyPattern = /^\/?images\/(?:antharas|baium|core|default|frintezza|orfen2?|queen-ant|valakas|zaken)\.jpg$/i

export interface Profile {
  imageUrl?: string | null
  imageDisplayMode?: 'thumbnail' | 'banner'
  embedColor?: string
  location?: string | null
  notes?: string | null
}

/** Old packaged illustrations are not user uploads and are no longer served. */
export function legacyBundledImage(url?: string | null) {
  if (!url) return false
  if (legacyPattern.test(url)) return true
  try {
    const u = new URL(url)
    return u.origin === new URL(process.env.FRONTEND_URL || 'http://localhost:3000').origin &&
      legacyPattern.test(u.pathname) && !u.search && !u.hash
  } catch {
    return false
  }
}

/** Remote images are referenced (not fetched by this application). Disallow local/IP-private URLs. */
export function publicHttpsImage(url: string) {
  try {
    const u = new URL(url)
    if (!url.startsWith('https://') || u.protocol !== 'https:' ||
        u.username || u.password || u.port || !u.hostname || url.length > 1900 || /[\s\u0000-\u001f]/.test(url)) return false
    const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '')
    if (ipaddr.isValid(host)) return ipaddr.process(host).range() === 'unicast'
    return host.includes('.') && !/(?:^|\.)(?:localhost|local|internal|lan|home|invalid|test)$/.test(host)
  } catch {
    return false
  }
}

function uploadParts(guild: string, url?: string | null) {
  let local = url
  try {
    if (url?.startsWith('https://') || url?.startsWith('http://')) {
      const parsed = new URL(url)
      if (parsed.origin === new URL(process.env.FRONTEND_URL || 'http://localhost:3000').origin &&
          !parsed.search && !parsed.hash) local = parsed.pathname
    }
  } catch { return }
  const match = local && uploadPattern.exec(local)
  if (!match || match[1] !== guild || !guildId.test(guild)) return
  const root = resolve(process.cwd(), 'uploads')
  return { dirs: [root, join(root, 'bosses'), join(root, 'bosses', guild)], file: match[2] }
}
export function checkImage(guild: string, url?: string | null) {
  if (!url) return
  if (legacyBundledImage(url)) throw new BadRequestException('Choose an uploaded image instead of a removed default image')
  if (uploadParts(guild, url)) return
  // A full URL to our own upload store must pass the same guild/path check.
  try {
    const parsed = new URL(url)
    if (parsed.origin === new URL(process.env.FRONTEND_URL || 'http://localhost:3000').origin &&
        parsed.pathname.startsWith('/uploads/')) throw new BadRequestException('Image belongs to another guild or has an invalid path')
  } catch (e) { if (e instanceof BadRequestException) throw e }
  if (publicHttpsImage(url)) return
  throw new BadRequestException('Expected an HTTPS public image or a guild upload')
}

async function ensureUploadDir(dir: string) {
  try {
    await mkdir(dir, { mode: 0o755 })
  } catch (e: any) {
    if (e?.code !== 'EEXIST') throw e
  }
  const stat = await lstat(dir)
  if (!stat.isDirectory() || stat.isSymbolicLink())
    throw new BadRequestException('Invalid upload directory')
}

export async function saveImage(guild: string, buf: Buffer, mime: string) {
  if (!guildId.test(guild) || !buf?.length || buf.length > limit || !formats.includes(mime))
    throw new BadRequestException('Expected PNG, JPEG, GIF or WebP up to 2 MiB')
  let output: Buffer, ext: string
  try {
    const img = sharp(buf, {
      animated: true,
      limitInputPixels: 16000000,
      failOn: 'warning',
    })
    const meta = await img.metadata()
    const pages = meta.pages ?? 1, height = meta.pageHeight ?? meta.height ?? 0
    if ('image/' + meta.format !== mime || !meta.width || !height ||
        meta.width > 4096 || height > 4096 || pages > 60 ||
        meta.width * height * pages > 16000000 ||
        meta.width * (meta.height ?? 0) > 16000000) throw new Error()
    ext = meta.format!
    // Re-encode and strip input metadata. Do not retain arbitrary original bytes.
    output = await img.toBuffer()
    if (output.length > limit) throw new Error()
  } catch {
    throw new BadRequestException('Invalid or oversized image')
  }
  const root = resolve(process.cwd(), 'uploads')
  const dirs = [root, join(root, 'bosses'), join(root, 'bosses', guild)]
  for (const dir of dirs) await ensureUploadDir(dir)
  const file = randomUUID() + '.' + ext
  await writeFile(join(dirs[2], file), output, { flag: 'wx', mode: 0o644 })
  return '/uploads/bosses/' + guild + '/' + file
}

/** A local cover may only read a regular, bounded file in the correct guild; no symlinks. */
export async function readGuildImage(guild: string, url?: string | null) {
  const upload = uploadParts(guild, url)
  if (!upload) return
  try {
    for (const dir of upload.dirs) {
      const stat = await lstat(dir)
      if (!stat.isDirectory() || stat.isSymbolicLink()) return
    }
    const handle = await open(join(upload.dirs[2], upload.file), constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      const stat = await handle.stat()
      if (!stat.isFile() || !stat.size || stat.size > limit) return
      const buffer = Buffer.alloc(stat.size)
      const result = await handle.read(buffer, 0, stat.size, 0)
      if (result.bytesRead !== stat.size) return
      return buffer
    } finally { await handle.close() }
  } catch { return }
}

export async function discordProfile(
  guild: string,
  options: Profile & { image?: Attachment },
) {
  const { location, notes, image } = options
  const profile: Profile = {}
  if (location != null) profile.location = location
  if (notes != null) profile.notes = notes
  if (options.imageUrl) {
    checkImage(guild, options.imageUrl)
    profile.imageUrl = options.imageUrl
  }
  if (image) {
    let url: URL
    try { url = new URL(image.url) } catch { throw new BadRequestException('Invalid attachment URL') }
    if (url.origin !== 'https://cdn.discordapp.com' || url.username || url.password ||
        !/^\/attachments\/\d{16,20}\/\d{16,20}\//.test(url.pathname) ||
        !image.size || image.size > limit)
      throw new BadRequestException('Expected a Discord image attachment up to 2 MiB')
    const res = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    }).catch(() => null)
    if (!res?.ok || !res.body) throw new BadRequestException('Discord image could not be retrieved')
    const length = res.headers.get('content-length')
    if (length && Number(length) > limit) {
      await res.body.cancel()
      throw new BadRequestException('Image too large')
    }
    const reader = res.body.getReader(), parts: Uint8Array[] = []
    let size = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.length
        if (size > limit) {
          await reader.cancel()
          throw new BadRequestException('Image too large')
        }
        parts.push(value)
      }
    } catch { throw new BadRequestException('Invalid or oversized attachment') }
    finally { reader.releaseLock() }
    profile.imageUrl = await saveImage(guild, Buffer.concat(parts),
      (image.contentType ?? res.headers.get('content-type') ?? '').split(';')[0].trim())
  }
  return profile
}

/** Unconfigured or removed legacy images yield a text-only embed, not scraped game art. */
export function publicImage(b: Profile & { bossName: string }, guild: string) {
  try {
    const path = b.imageUrl
    if (!path || legacyBundledImage(path)) return
    const upload = uploadParts(guild, path)
    if (!upload) {
      checkImage(guild, path)
      return publicHttpsImage(path) ? new URL(path).href : undefined
    }
    for (const dir of upload.dirs) {
      const stat = lstatSync(dir)
      if (!stat.isDirectory() || stat.isSymbolicLink()) return
    }
    const stat = lstatSync(join(upload.dirs[2], upload.file))
    if (!stat.isFile() || stat.isSymbolicLink() || !stat.size || stat.size > limit) return
    return new URL(path, process.env.FRONTEND_URL).href
  } catch { return }
}
