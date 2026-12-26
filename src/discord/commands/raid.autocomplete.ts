import { Injectable } from '@nestjs/common'
import { AutocompleteInteraction } from 'discord.js'
import { AutocompleteInterceptor } from 'necord'
import { BossService } from '../../boss/boss.service'
import { KillLog } from '../../kill-log/entities/kill-log.entity'

export function priority(log?: KillLog, now = Date.now()) {
  if (!log || log.windowEnd.getTime() <= now) return Infinity
  return Math.max(0, log.windowStart.getTime() - now)
}
@Injectable()
export class RaidAutocomplete extends AutocompleteInterceptor {
  constructor(private bosses: BossService) {
    super()
  }
  async transformOptions(i: AutocompleteInteraction) {
    if (!i.guildId) {
      await i.respond([])
      return
    }
    const q = i.options.getFocused().toLowerCase(),
      now = Date.now()
    const results = (await this.bosses.getGuildBossPool(i.guildId))
      .filter((b) =>
        (b.displayName + ' ' + b.bossName).toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          priority(a.log, now) - priority(b.log, now) ||
          a.displayName.localeCompare(b.displayName),
      )
      .slice(0, 25)
      .map((b) => ({ name: b.displayName.slice(0, 100), value: b.bossName }))
    await i.respond(results).catch(() => {})
  }
}
