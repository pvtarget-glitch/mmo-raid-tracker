import { Injectable, Logger, UseGuards } from '@nestjs/common'
import { Context, SlashCommand, SlashCommandContext } from 'necord'
import { EmbedBuilder } from 'discord.js'

import { formatHours } from '../../i18n/hours'
import { BossService } from '../../boss/boss.service'
import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { BossType } from '../../common/boss-defaults'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'

@Injectable()
@UseGuards(CommandEnabledGuard)
export class SettingsCommand {
  private readonly logger = new Logger(SettingsCommand.name)

  constructor(
    private readonly bossService: BossService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
  ) {}

  @SlashCommand({ name: 'settings', description: 'Show current boss settings' })
  async handle(@Context() [interaction]: SlashCommandContext) {
    await interaction.deferReply({ flags: 64 })
    const guild = interaction.guild!
    const lang = await this.guildService.getLanguage(guild.id)
    const t = this.i18n.t(lang)

    try {
      const allSettings = await this.bossService.getGuildBossPool(guild.id)
      if (allSettings.length === 0) {
        await interaction.editReply({ content: t.settingsNone })
        return
      }

      const embeds: EmbedBuilder[] = []
      for (const [type, title, color] of [
        [BossType.EPIC, t.settingsEpicTitle, 0x3498db],
        [BossType.RAID, t.settingsRaidTitle, 0x3498db],
        [BossType.NOBLESS, t.settingsNoblessTitle, 0xe67e22],
        ['custom', t.settingsCustomTitle, 0x9b59b6],
      ] as const) {
        const rows = allSettings
          .filter((b) => b.type === type)
          .map((b) =>
            b.plan && b.plan.mode !== 'interval'
              ? '• **' +
                b.displayName +
                '** · ' +
                (lang === 'ru'
                  ? {
                      weekly: 'Дни недели',
                      daily: 'Ежедневно',
                      calendar: 'Даты',
                    }
                  : { weekly: 'Weekdays', daily: 'Daily', calendar: 'Dates' })[
                  b.plan.mode
                ] +
                (b.plan.mode === 'daily' ? '' : ' ' + b.plan.days) +
                ' · ' +
                b.plan.time +
                ' UTC · ' +
                formatHours(b.spawnWindowHours) +
                (lang === 'ru' ? ' ч (окно)' : ' h window')
              : t.settingsFormat(
                  b.displayName,
                  b.respawnHours,
                  b.spawnWindowHours,
                ),
          )
        let page = ''
        for (const row of rows) {
          if (page.length + row.length + 1 > 4000) {
            embeds.push(
              new EmbedBuilder()
                .setTitle(title)
                .setColor(color)
                .setDescription(page),
            )
            page = ''
          }
          page += (page ? '\n' : '') + row
        }
        if (page)
          embeds.push(
            new EmbedBuilder()
              .setTitle(title)
              .setColor(color)
              .setDescription(page),
          )
      }
      embeds.push(
        new EmbedBuilder()
          .setTitle(t.settingsInfoTitle)
          .setColor(0x2ecc71)
          .setDescription(t.settingsInfoText),
      )

      // Discord limits the combined embed text of a message to 6000 characters.
      let batch: EmbedBuilder[] = []
      let size = 0,
        first = true
      for (const embed of embeds) {
        if (size + embed.length > 6000 || batch.length === 10) {
          if (first) await interaction.editReply({ embeds: batch })
          else await interaction.followUp({ embeds: batch, flags: 64 })
          first = false
          batch = []
          size = 0
        }
        size += embed.length
        batch.push(embed)
      }
      if (first) await interaction.editReply({ embeds: batch })
      else await interaction.followUp({ embeds: batch, flags: 64 })
    } catch (error) {
      this.logger.error('Settings command error:', error)
      await interaction.editReply({ content: t.error })
    }
  }
}
