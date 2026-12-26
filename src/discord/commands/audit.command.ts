import { Injectable, Logger, UseGuards } from '@nestjs/common'
import { Context, SlashCommand, SlashCommandContext } from 'necord'
import { EmbedBuilder, PermissionFlagsBits } from 'discord.js'

import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { SettingsLogService } from '../../settings-log/settings-log.service'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'

@Injectable()
@UseGuards(CommandEnabledGuard)
export class AuditCommand {
  private readonly logger = new Logger(AuditCommand.name)

  constructor(
    private readonly settingsLogService: SettingsLogService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
  ) {}

  @SlashCommand({
    name: 'audit',
    description: 'Show recent settings changes (admin only)',
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  async handle(@Context() [interaction]: SlashCommandContext) {
    const guild = interaction.guild!
    const lang = await this.guildService.getLanguage(guild.id)
    const t = this.i18n.t(lang)

    if (
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.reply({ content: t.adminOnly, flags: 64 })
      return
    }
    await interaction.deferReply({ flags: 64 })

    try {
      const logs = await this.settingsLogService.getRecentByGuild(guild.id, 15)
      if (logs.length === 0) {
        await interaction.editReply(t.auditEmpty)
        return
      }

      const lines = logs.map((log) => {
        const ts = Math.floor(log.createdAt.getTime() / 1000)
        const oldStr = log.oldValues ? JSON.stringify(log.oldValues) : '—'
        const newStr = log.newValues ? JSON.stringify(log.newValues) : '—'
        return `<t:${ts}:f> **${log.action}** \`${log.targetBoss}\` ${lang === 'ru' ? 'Автор' : 'By'} ${log.userTag}\n  ${lang === 'ru' ? 'Было' : 'Old'}: \`${oldStr}\`\n  ${lang === 'ru' ? 'Стало' : 'New'}: \`${newStr}\``
      })

      const embed = new EmbedBuilder()
        .setTitle(t.auditTitle)
        .setColor(0x607d8b)
        .setDescription(lines.join('\n\n').slice(0, 4000))
        .setFooter({ text: t.auditFooter(logs.length) })

      await interaction.editReply({ embeds: [embed] })
    } catch (error) {
      this.logger.error('Audit command error:', error)
      await interaction.editReply(t.error)
    }
  }
}
