import { AttachmentOption } from 'necord'
import { Attachment } from 'discord.js'
import { StringOption, NumberOption } from 'necord'

export class CustomBossEditDto {
  @StringOption({
    name: 'name',
    description: 'Boss name (slug) to edit',
    required: true,
    autocomplete: true,
  })
  name: string

  @StringOption({
    name: 'display-name',
    description: 'New display name',
    required: false,
  })
  displayName?: string

  @NumberOption({
    name: 'respawn-hours',
    description: 'New respawn timer in hours',
    required: false,
  })
  respawnHours?: number

  @NumberOption({
    name: 'spawn-window-hours',
    description: 'New spawn window duration in hours',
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
