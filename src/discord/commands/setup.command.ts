import { KillLogService } from '../../kill-log/kill-log.service'
import { CustomBossService } from '../../custom-boss/custom-boss.service'
import { UseInterceptors } from '@nestjs/common'
import { RaidAutocomplete } from './raid.autocomplete'
import { Injectable, Logger, UseGuards } from '@nestjs/common'
import { Context, Options, SlashCommand, SlashCommandContext } from 'necord'
import { Client, PermissionFlagsBits } from 'discord.js'

import { BossService } from '../../boss/boss.service'
import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { SettingsLogService } from '../../settings-log/settings-log.service'
import { SettingsAction } from '../../settings-log/entities/settings-log.entity'
import { ChannelHelper } from '../helpers/channel.helper'
import { buildSettingsSetupLogEmbed } from '../embeds/embed-builders'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'
import { SetupOptionsDto } from './dto/setup-options.dto'

@Injectable()
@UseGuards(CommandEnabledGuard)
export class SetupCommand {
  private readonly logger = new Logger(SetupCommand.name)

  constructor(
    private readonly kills: KillLogService,
    private readonly custom: CustomBossService,
    private readonly bossService: BossService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
    private readonly settingsLogService: SettingsLogService,
    private readonly channelHelper: ChannelHelper,
    private readonly client: Client,
  ) {}

  @SlashCommand({
    name: 'setup',
    description: 'Set the respawn interval and spawn window for a boss',
  })
  @UseInterceptors(RaidAutocomplete)
  async handle(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: SetupOptionsDto,
  ) {
    const guild = interaction.guild!
    const lang = await this.guildService.getLanguage(guild.id)
    const t = this.i18n.t(lang)

    if (
      !(await this.kills.allowed(interaction, 3)) ||
      (options.mentionRole &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator))
    ) {
      await interaction.reply({
        content: options.mentionRole ? t.adminOnly : t.raidDenied,
        flags: 64,
      })
      return
    }
    await interaction.deferReply({ flags: 64 })

    const { bossName, respawnTimerInHours, spawnWindowInHours } = options
    const spawnWindow = spawnWindowInHours ?? 4

    try {
      const boss = (await this.bossService.getGuildBossPool(guild.id)).find(
        (b) => b.bossName === bossName,
      )
      if (
        !boss ||
        respawnTimerInHours < 0 ||
        respawnTimerInHours > 8760 ||
        spawnWindow < 0.01 ||
        spawnWindow > 8760 ||
        options.mentionRole?.id === guild.id ||
        options.mentionRole?.managed
      )
        throw new Error('Invalid settings')
      const currentSettings = await this.bossService.getSettings(
        guild.id,
        bossName,
      )
      const oldRespawn = currentSettings ? currentSettings.respawnHours : null
      const oldWindow = currentSettings
        ? currentSettings.spawnWindowHours
        : null

      const role = options.mentionRole
        ? { mentionRoleId: options.mentionRole.id }
        : {}
      if (boss.custom)
        await this.custom.update(guild.id, bossName, {
          respawnHours: respawnTimerInHours,
          spawnWindowHours: spawnWindow,
          ...role,
        })
      else
        await this.bossService.upsert(
          guild.id,
          bossName,
          respawnTimerInHours,
          spawnWindow,
          role,
        )

      await this.settingsLogService.log({
        guildId: guild.id,
        guildName: guild.name,
        action: SettingsAction.BOSS_SETUP,
        targetBoss: bossName,
        oldValues: { respawnHours: oldRespawn, spawnWindowHours: oldWindow },
        newValues: {
          respawnHours: respawnTimerInHours,
          spawnWindowHours: spawnWindow,
        },
        userId: interaction.user.id,
        userTag: interaction.user.tag,
      })

      try {
        const category = await this.channelHelper.bossCategory(
          guild,
          this.client,
          boss,
        )
        const channel = await this.channelHelper.findOrCreateTextChannel(
          guild,
          this.client,
          bossName,
          category,
        )

        const logEmbed = buildSettingsSetupLogEmbed(t, {
          userTag: interaction.user.tag,
          userId: interaction.user.id,
          bossName,
          oldRespawn:
            oldRespawn !== null ? String(oldRespawn) : t.setupLogDefault,
          newRespawn: respawnTimerInHours,
          oldWindow: oldWindow !== null ? String(oldWindow) : t.setupLogDefault,
          newWindow: spawnWindow,
        })

        if (
          channel
            .permissionsFor(this.client.user!)
            ?.has([
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.EmbedLinks,
            ])
        ) {
          await channel.send({ embeds: [logEmbed] })
        }
      } catch (logError) {
        this.logger.error('Error sending setup log to Discord:', logError)
      }

      await interaction.editReply({
        content: t.setupSuccess(bossName, respawnTimerInHours, spawnWindow),
      })
    } catch (error) {
      this.logger.error('Setup command error:', error)
      await interaction.editReply({ content: t.setupSaveError })
    }

    setTimeout(() => interaction.deleteReply().catch(() => {}), 5000)
  }
}
