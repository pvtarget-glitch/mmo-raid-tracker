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
import { DataSource } from 'typeorm'
class Signup {
  @StringOption({
    name: 'boss',
    description: 'Boss',
    autocomplete: true,
    required: true,
  })
  boss: string
  @StringOption({
    name: 'action',
    description: 'Register, leave or set personal alerts',
    required: true,
    choices: [
      'Tank',
      'Healer',
      'DPS',
      'Support',
      'Leave',
      'DM on',
      'DM off',
    ].map((value) => ({ name: value, value })),
  })
  action: string
}
@Injectable()
@UseGuards(CommandEnabledGuard)
export class SignupCommand {
  constructor(
    private db: DataSource,
    private bosses: BossService,
    private kills: KillLogService,
  ) {}
  @SlashCommand({
    name: 'signup',
    description: 'Raid roster and personal reminders',
  })
  @UseInterceptors(RaidAutocomplete)
  async run(@Context() [i]: SlashCommandContext, @Options() o: Signup) {
    await i.deferReply({ flags: 64 })
    const ru = i.locale === 'ru'
    if (!i.guildId || !(await this.kills.allowed(i, 1)))
      return i.editReply(ru ? 'Нет доступа' : 'No access')
    const b = (await this.bosses.getGuildBossPool(i.guildId)).find(
      (x) => x.bossName === o.boss,
    )
    if (!b) return i.editReply(ru ? 'Босс недоступен' : 'Boss unavailable')
    if (o.action.startsWith('DM '))
      await this.db.query(
        o.action === 'DM on'
          ? 'INSERT INTO raid_subscriptions(guild_id,boss_name,user_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING'
          : 'DELETE FROM raid_subscriptions WHERE guild_id=$1 AND boss_name=$2 AND user_id=$3',
        [i.guildId, o.boss, i.user.id],
      )
    else {
      if (!b.log) return i.editReply(ru ? 'Нет таймера' : 'No active timer')
      const args = [i.guildId, b.log.id, i.user.id]
      if (o.action === 'Leave')
        await this.db.query(
          'DELETE FROM raid_roster WHERE guild_id=$1 AND log_id=$2 AND user_id=$3',
          args,
        )
      else
        await this.db.query(
          'INSERT INTO raid_roster VALUES($1,$2,$3,$4,$5) ON CONFLICT(guild_id,log_id,user_id) DO UPDATE SET tag=$4,job=$5',
          [...args, i.user.tag, o.action],
        )
    }
    return i.editReply('✓ ' + b.displayName + ' · ' + o.action)
  }
}
