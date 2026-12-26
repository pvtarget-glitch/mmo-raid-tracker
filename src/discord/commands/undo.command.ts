import { Injectable, UseGuards, UseInterceptors } from '@nestjs/common'
import {
  SlashCommand,
  SlashCommandContext,
  Context,
  Options,
  StringOption,
  IntegerOption,
} from 'necord'
import { BossService } from '../../boss/boss.service'
import { KillLogService } from '../../kill-log/kill-log.service'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'
import { RaidAutocomplete } from './raid.autocomplete'
class Correction {
  @StringOption({
    name: 'boss',
    description: 'Boss',
    autocomplete: true,
    required: true,
  })
  boss: string
  @IntegerOption({
    name: 'minutes',
    description: 'Correct time to minutes ago instead of undo',
    required: false,
    min_value: 0,
    max_value: 10080,
  })
  minutes?: number
}
@Injectable()
@UseGuards(CommandEnabledGuard)
export class UndoCommand {
  constructor(
    private bosses: BossService,
    private kills: KillLogService,
  ) {}
  @SlashCommand({
    name: 'undo',
    description: 'Undo latest report or correct minutes ago',
  })
  @UseInterceptors(RaidAutocomplete)
  async handle(@Context() [i]: SlashCommandContext, @Options() o: Correction) {
    await i.deferReply({ flags: 64 })
    const ru = i.locale === 'ru'
    try {
      if (!i.guildId || !(await this.kills.allowed(i, 3)))
        return i.editReply(ru ? 'Нужна роль лидера' : 'Raid leader required')
      const b = (await this.bosses.getGuildBossPool(i.guildId)).find(
        (x) => x.bossName === o.boss,
      )
      const [last] = await this.kills.getRecentByBoss(i.guildId, o.boss, 1)
      if (!b || !last || +last.createdAt > i.createdTimestamp) throw new Error()
      await this.kills.correct(
        i.guildId,
        b,
        last.id,
        i.user.id,
        o.minutes == null
          ? undefined
          : new Date(Date.now() - 60000 * o.minutes),
      )
      return i.editReply(
        (ru ? 'Обновлено ' : 'Updated ') + b.displayName + ' #' + last.id,
      )
    } catch {
      return i.editReply(
        ru ? 'Проверьте отчёт и время' : 'Check latest report and time',
      )
    }
  }
}
