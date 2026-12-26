import { discordProfile } from '../../common/profile'
import { Injectable, Logger, UseGuards, UseInterceptors } from '@nestjs/common'
import { EmbedBuilder, PermissionFlagsBits } from 'discord.js'
import { Context, Options, SlashCommand, SlashCommandContext } from 'necord'

import { RedisCacheService } from '../../cache/redis-cache.service'
import { CustomBossService } from '../../custom-boss/custom-boss.service'
import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { SettingsAction } from '../../settings-log/entities/settings-log.entity'
import { SettingsLogService } from '../../settings-log/settings-log.service'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'

import { CustomBossAutocomplete } from './custom-boss.autocomplete'
import { CustomBossAddDto } from './dto/custom-boss-add.dto'
import { CustomBossDeleteDto } from './dto/custom-boss-delete.dto'
import { CustomBossEditDto } from './dto/custom-boss-edit.dto'

@Injectable()
@UseGuards(CommandEnabledGuard)
export class CustomBossCommands {
  private readonly logger = new Logger(CustomBossCommands.name)

  constructor(
    private readonly customBossService: CustomBossService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
    private readonly settingsLogService: SettingsLogService,
    private readonly cache: RedisCacheService,
  ) {}

  private async safeDeferReply(interaction: any): Promise<boolean> {
    try {
      const start = Date.now()
      await Promise.race([
        interaction.deferReply({ flags: 64 }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 2800),
        ),
      ])
      this.logger.debug(`deferReply took ${Date.now() - start}ms`)
      return true
    } catch (err) {
      if (
        (err instanceof Error && 'code' in err && err.code === 10062) ||
        (err instanceof Error ? err.message : String(err)) === 'timeout'
      ) {
        this.logger.warn(
          `Interaction expired, skipping. Age: ${Date.now() - interaction.createdTimestamp}ms`,
        )
        return false
      }
      throw err
    }
  }

  // ─── /custom-boss-add ─────────────────────────────────

  @SlashCommand({
    name: 'custom-boss-add',
    description: 'Add a custom boss for this server',
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  async addBoss(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: CustomBossAddDto,
  ) {
    const guild = interaction.guild!

    if (
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.reply({
        content: interaction.locale === 'ru' ? 'Нет прав' : 'No permission',
        flags: 64,
      })
      return
    }

    if (!(await this.safeDeferReply(interaction))) return

    const slug = options.name
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\-]/g, '')

    if (!slug) {
      const lang = await this.guildService.getLanguage(guild.id)
      const t = this.i18n.t(lang)
      await interaction.editReply(t.customBossInvalidName)
      return
    }

    // Параллельно получаем язык и проверяем существование босса
    const [lang, existing] = await Promise.all([
      this.guildService.getLanguage(guild.id),
      this.customBossService.findOne(guild.id, slug),
    ])
    const t = this.i18n.t(lang)

    if (existing) {
      await interaction.editReply(t.customBossExists(slug))
      return
    }

    const spawnWindow = options.spawnWindowHours ?? 4

    try {
      await this.customBossService.create({
        ...(await discordProfile(guild.id, options)),
        guildId: guild.id,
        bossName: slug,
        displayName: options.displayName,
        respawnHours: options.respawnHours,
        spawnWindowHours: spawnWindow,
        createdById: interaction.user.id,
        createdByTag: interaction.user.tag,
      })

      await this.settingsLogService.log({
        guildId: guild.id,
        guildName: guild.name,
        action: SettingsAction.CUSTOM_BOSS_CREATE,
        targetBoss: slug,
        oldValues: null,
        newValues: {
          displayName: options.displayName,
          respawnHours: options.respawnHours,
          spawnWindowHours: spawnWindow,
        },
        userId: interaction.user.id,
        userTag: interaction.user.tag,
      })

      await this.cache.invalidateGuild(guild.id)
      await interaction.editReply(
        t.customBossAdded(
          options.displayName,
          slug,
          options.respawnHours,
          spawnWindow,
        ),
      )
    } catch (error) {
      this.logger.error('custom-boss-add error:', error)
      await interaction.editReply(t.customBossAddError)
    }
  }

  // ─── /custom-boss-edit ────────────────────────────────

  @SlashCommand({
    name: 'custom-boss-edit',
    description: 'Edit a custom boss',
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @UseInterceptors(CustomBossAutocomplete)
  async editBoss(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: CustomBossEditDto,
  ) {
    const guild = interaction.guild!

    if (
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.reply({
        content: interaction.locale === 'ru' ? 'Нет прав' : 'No permission',
        flags: 64,
      })
      return
    }

    if (!(await this.safeDeferReply(interaction))) return

    // Параллельно получаем язык и существующего босса
    const [lang, existing] = await Promise.all([
      this.guildService.getLanguage(guild.id),
      this.customBossService.findOne(guild.id, options.name),
    ])
    const t = this.i18n.t(lang)

    if (!existing) {
      await interaction.editReply(t.customBossNotFound(options.name))
      return
    }

    const oldValues = {
      displayName: existing.displayName,
      respawnHours: existing.respawnHours,
      spawnWindowHours: existing.spawnWindowHours,
    }

    const partial: any = {}
    if (options.displayName != null) partial.displayName = options.displayName
    if (options.respawnHours != null)
      partial.respawnHours = options.respawnHours
    if (options.spawnWindowHours != null)
      partial.spawnWindowHours = options.spawnWindowHours

    if (
      Object.keys(partial).length === 0 &&
      !options.image &&
      !options.imageUrl &&
      !options.location &&
      !options.notes
    ) {
      await interaction.editReply(t.customBossNothingChanged)
      return
    }

    try {
      Object.assign(partial, await discordProfile(guild.id, options))
      await this.customBossService.update(guild.id, options.name, partial)

      await this.settingsLogService.log({
        guildId: guild.id,
        guildName: guild.name,
        action: SettingsAction.CUSTOM_BOSS_EDIT,
        targetBoss: options.name,
        oldValues,
        newValues: { ...oldValues, ...partial },
        userId: interaction.user.id,
        userTag: interaction.user.tag,
      })

      await this.cache.invalidateGuild(guild.id)
      await interaction.editReply(t.customBossUpdated(options.name))
    } catch (error) {
      this.logger.error('custom-boss-edit error:', error)
      await interaction.editReply(t.customBossEditError)
    }
  }

  // ─── /custom-boss-delete ──────────────────────────────

  @SlashCommand({
    name: 'custom-boss-delete',
    description: 'Delete a custom boss',
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @UseInterceptors(CustomBossAutocomplete)
  async deleteBoss(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: CustomBossDeleteDto,
  ) {
    const guild = interaction.guild!

    if (
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.reply({
        content: interaction.locale === 'ru' ? 'Нет прав' : 'No permission',
        flags: 64,
      })
      return
    }

    if (!(await this.safeDeferReply(interaction))) return

    // Параллельно получаем язык и существующего босса
    const [lang, existing] = await Promise.all([
      this.guildService.getLanguage(guild.id),
      this.customBossService.findOne(guild.id, options.name),
    ])
    const t = this.i18n.t(lang)

    if (!existing) {
      await interaction.editReply(t.customBossNotFound(options.name))
      return
    }

    try {
      await this.customBossService.delete(guild.id, options.name)

      await this.settingsLogService.log({
        guildId: guild.id,
        guildName: guild.name,
        action: SettingsAction.CUSTOM_BOSS_DELETE,
        targetBoss: options.name,
        oldValues: {
          displayName: existing.displayName,
          respawnHours: existing.respawnHours,
          spawnWindowHours: existing.spawnWindowHours,
        },
        newValues: null,
        userId: interaction.user.id,
        userTag: interaction.user.tag,
      })

      await this.cache.invalidateGuild(guild.id)
      await interaction.editReply(
        t.customBossDeleted(existing.displayName, options.name),
      )
    } catch (error) {
      this.logger.error('custom-boss-delete error:', error)
      await interaction.editReply(t.customBossDeleteError)
    }
  }

  // ─── /custom-boss-list ────────────────────────────────

  @SlashCommand({
    name: 'custom-boss-list',
    description: 'List all custom bosses for this server',
  })
  async listBosses(@Context() [interaction]: SlashCommandContext) {
    if (!(await this.safeDeferReply(interaction))) return

    const guild = interaction.guild!

    // Параллельно получаем язык и список боссов
    const [lang, bosses] = await Promise.all([
      this.guildService.getLanguage(guild.id),
      this.customBossService.findByGuild(guild.id),
    ])
    const t = this.i18n.t(lang)

    if (bosses.length === 0) {
      await interaction.editReply(t.customBossListEmpty)
      return
    }

    const pages: string[] = []
    let page = ''
    for (const b of bosses) {
      const line = t.customBossListFormat(
        b.displayName,
        b.bossName,
        b.respawnHours,
        b.spawnWindowHours,
      )
      if (page.length + line.length + 1 > 4000) {
        pages.push(page)
        page = ''
      }
      page += (page ? '\n' : '') + line
    }
    if (page) pages.push(page)
    for (const [index, content] of pages.entries()) {
      const embed = new EmbedBuilder()
        .setTitle(t.customBossListTitle)
        .setColor(0x9b59b6)
        .setDescription(content)
        .setFooter({
          text:
            t.customBossListTotal(bosses.length) +
            (pages.length > 1 ? ' · ' + (index + 1) + '/' + pages.length : ''),
        })
      if (index === 0) await interaction.editReply({ embeds: [embed] })
      else await interaction.followUp({ embeds: [embed], flags: 64 })
    }
  }
}
