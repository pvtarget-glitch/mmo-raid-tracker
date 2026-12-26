import { BossService } from '../../boss/boss.service'
import { Injectable, UseGuards } from '@nestjs/common'
import { Context, SlashCommand, SlashCommandContext } from 'necord'
import { EmbedBuilder } from 'discord.js'

import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { BossType } from '../../common/boss-defaults'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'

@Injectable()
@UseGuards(CommandEnabledGuard)
export class DefaultCommand {
  constructor(
    private bosses: BossService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
  ) {}

  @SlashCommand({ name: 'default', description: 'Show default respawn values' })
  async handle(@Context() [interaction]: SlashCommandContext) {
    await interaction.deferReply({ flags: 64 })
    const lang = await this.guildService.getLanguage(interaction.guild!.id)
    const t = this.i18n.t(lang)

    const defaults = await this.bosses.defaults(interaction.guildId!)
    const embed = new EmbedBuilder().setTitle(t.defaultTitle).setColor(0x2ecc71)
    const entries = Object.values(defaults)
    embed.setDescription(entries.length ? t.defaultDescription : t.defaultEmpty)
    for (const [type, title] of [
      [BossType.EPIC, t.defaultEpic],
      [BossType.RAID, t.defaultRaid],
      [BossType.NOBLESS, t.defaultNobless],
    ] as const) {
      const rows = entries
        .filter((v) => v.type === type)
        .map((v) =>
          t.defaultFormat(v.displayName, v.respawnHours, v.spawnWindowHours),
        )
      let value = ''
      for (const row of rows) {
        if (value.length + row.length + 1 > 1024) {
          embed.addFields({ name: title, value })
          value = ''
        }
        value += (value ? '\n' : '') + row
      }
      if (value) embed.addFields({ name: title, value })
    }
    if (entries.length)
      embed.addFields({ name: t.defaultInfo, value: t.defaultInfoText })

    await interaction.editReply({ embeds: [embed] })
  }
}
