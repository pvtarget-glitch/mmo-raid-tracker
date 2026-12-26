import { join } from 'node:path'
const sharp: typeof import('sharp').default = require('sharp').default ?? require('sharp')
import { readGuildImage } from '../../common/profile'

/** Only read guild-owned uploads or the project's original geometric placeholder. Never fetch remote URLs. */
export async function eventCover(
  guildId: string,
  _bossName: string,
  imageUrl?: string | null,
) {
  const uploaded = await readGuildImage(guildId, imageUrl)
  const paths = [uploaded, join(__dirname, '..', '..', 'images', 'placeholder.svg')]
  for (const source of paths) {
    if (!source) continue
    try {
      const jpeg = await sharp(source, { limitInputPixels: 16000000 })
        .rotate().resize(800, 320, { fit: 'cover' })
        .jpeg({ quality: 85 }).toBuffer()
      return 'data:image/jpeg;base64,' + jpeg.toString('base64')
    } catch { /* Missing/unreadable custom image: use neutral placeholder. */ }
  }
  return undefined
}
