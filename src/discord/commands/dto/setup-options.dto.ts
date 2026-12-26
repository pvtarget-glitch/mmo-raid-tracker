import { Role } from 'discord.js'
import { RoleOption, NumberOption, StringOption } from 'necord'

export class SetupOptionsDto {
  @StringOption({
    name: 'boss-name',
    description: 'Choose boss name',
    required: true,
    autocomplete: true,
  })
  bossName: string

  @NumberOption({
    name: 'respawn-timer-in-hours',
    description: 'Respawn timer [in hours]',
    required: true,
  })
  respawnTimerInHours: number

  @NumberOption({
    name: 'spawn-window-in-hours',
    description: 'Spawn window duration [in hours]',
    required: true,
  })
  spawnWindowInHours?: number
  @RoleOption({
    name: 'mention-role',
    description: 'Role for alerts',
    required: false,
  })
  mentionRole?: Role
}
