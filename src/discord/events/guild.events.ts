import { Injectable, Logger } from '@nestjs/common'
import { ChannelType, Client } from 'discord.js'
import { Context, ContextOf, On, Once } from 'necord'

import { CommandsService } from '../../api/commands/commands.service'
import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { TelegramService } from '../../telegram/telegram.service'
import { buildWelcomeEmbed } from '../embeds/embed-builders'
import { ChannelHelper } from '../helpers/channel.helper'

@Injectable()
export class GuildEvents {
  private readonly logger = new Logger(GuildEvents.name)

  constructor(
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
    private readonly telegram: TelegramService,
    private readonly channelHelper: ChannelHelper,
    private readonly commandsService: CommandsService,
    private readonly client: Client,
  ) {}

  @Once('ready')
  async onReady(@Context() [client]: ContextOf<'ready'>) {
    this.logger.log(
      `✅ ${client.user.tag} is online — ${client.guilds.cache.size} guilds`,
    )

    // Перехватываем сетевые ошибки клиента, чтобы не падал процесс
    client.on('error', (err) => {
      this.logger.error(
        `Discord client error (handled): ${err instanceof Error ? err.message : String(err)}`,
      )
    })

    const guildIds = Array.from(client.guilds.cache.keys())

    // Прогрев кеша языков и команд параллельно
    await Promise.all([
      // Языки
      (async () => {
        try {
          await Promise.all(
            guildIds.map((guildId) => this.guildService.getLanguage(guildId)),
          )
          this.logger.log(
            `✅ Language cache warmed for ${guildIds.length} guilds`,
          )
        } catch (err) {
          this.logger.warn(
            `Failed to warm language cache: ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      })(),

      // Команды для каждой гильдии
      (async () => {
        try {
          await Promise.all(
            guildIds.flatMap((guildId) =>
              this.commandsService
                .getCommandNames()
                .map((cmd) =>
                  this.commandsService.isCommandEnabled(cmd, guildId),
                ),
            ),
          )
          this.logger.log(
            `✅ Commands cache warmed for ${guildIds.length} guilds`,
          )
        } catch (err) {
          this.logger.warn(
            `Failed to warm commands cache: ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      })(),
    ])
  }

  @On('guildCreate')
  async onGuildCreate(@Context() [guild]: ContextOf<'guildCreate'>) {
    this.logger.log(`Bot added to guild "${guild.name}" (${guild.id})`)

    await this.guildService.findOrCreate(guild.id, guild.name)
    const lang = await this.guildService.getLanguage(guild.id)
    const t = this.i18n.t(lang)

    // ─── Telegram notification ────────────────────────
    try {
      const owner = await guild.fetchOwner()
      await this.telegram.notifyGuildAdded({
        guildName: guild.name,
        guildId: guild.id,
        memberCount: guild.memberCount,
        ownerTag: owner.user.tag,
        ownerId: owner.id,
      })
    } catch (e) {
      this.logger.warn(`Failed to send Telegram notification: ${e}`)
    }

    // ─── Welcome embeds in Discord ────────────────────
    try {
      const adminChannel = await this.channelHelper.createAdminChannel(
        guild,
        this.client,
      )

      const embeds = buildWelcomeEmbed(t)
      await adminChannel.send({ embeds: [embeds[0], embeds[1]] })
      await adminChannel.send({ embeds: [embeds[2], embeds[3]] })
      await adminChannel.send({ embeds: [embeds[4], embeds[5], embeds[6]] })

      await this.guildService.update(guild.id, {
        adminChannelId: adminChannel.id,
      })
      this.logger.log(`Admin channel created on guild "${guild.name}"`)
    } catch (error) {
      this.logger.error(
        `Error creating admin channel on "${guild.name}":`,
        error,
      )

      const fallbackChannel = guild.channels.cache.find(
        (ch) =>
          ch.type === ChannelType.GuildText &&
          ch
            .permissionsFor(this.client.user!)
            ?.has(['ViewChannel', 'SendMessages', 'EmbedLinks']),
      )

      if (fallbackChannel && fallbackChannel.isTextBased()) {
        const embeds = buildWelcomeEmbed(t)
        await fallbackChannel.send({ embeds: [embeds[0]] })
      }
    }

    // Прогрев кеша команд для новой гильдии
    try {
      await Promise.all(
        this.commandsService
          .getCommandNames()
          .map((cmd) => this.commandsService.isCommandEnabled(cmd, guild.id)),
      )
    } catch (err) {
      this.logger.warn(
        `Failed to warm commands cache for ${guild.name}: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }

  @On('guildDelete')
  async onGuildDelete(@Context() [guild]: ContextOf<'guildDelete'>) {
    this.logger.log(`Bot removed from guild "${guild.name}" (${guild.id})`)
    await this.guildService.remove(guild.id)
    await this.telegram.notifyGuildRemoved({
      guildName: guild.name,
      guildId: guild.id,
    })
  }
}
