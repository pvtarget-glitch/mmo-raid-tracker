import { AttachmentOption } from 'necord'
import { Attachment } from 'discord.js'
import { StringOption, NumberOption } from 'necord'

export class CustomBossAddDto {
  @StringOption({
    name: 'name',
    description: 'Boss name (slug, no spaces, e.g. "storm-guardian")',
    required: true,
  })
  name: string

  @StringOption({
    name: 'display-name',
    description: 'Display name (e.g. "Storm Guardian")',
    required: true,
  })
  displayName: string

  @NumberOption({
    name: 'respawn-hours',
    description: 'Respawn timer in hours',
    required: true,
  })
  respawnHours: number

  @NumberOption({
    name: 'spawn-window-hours',
    description: 'Spawn window duration in hours (default: 4)',
    required: false,
  })
  spawnWindowHours?: number

  @AttachmentOption({
    name: 'image',
    description: 'PNG, JPEG, WebP or GIF up to 2 MiB',
    required: false,
  })
  image?: Attachment
  @StringOption({
    name: 'image-url',
    description: 'HTTPS image URL',
    required: false,
    max_length: 1900,
  })
  imageUrl?: string
  @StringOption({
    name: 'location',
    description: 'Raid location',
    required: false,
    max_length: 200,
  })
  location?: string
  @StringOption({
    name: 'notes',
    description: 'Tactics',
    required: false,
    max_length: 900,
  })
  notes?: string
}
