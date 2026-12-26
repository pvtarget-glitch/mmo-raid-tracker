import { Injectable, Logger } from '@nestjs/common'
import {
  CategoryChannel,
  ChannelType,
  Client,
  Guild,
  PermissionFlagsBits,
  TextChannel,
  VoiceChannel,
} from 'discord.js'
import { RedisCacheService } from '../../cache/redis-cache.service'

@Injectable()
export class ChannelHelper {
  private readonly logger = new Logger(ChannelHelper.name)

  constructor(private readonly cache: RedisCacheService) {}

  // ─── Cache keys ───────────────────────────────────────

  private keyCategory(guildId: string, type: string): string {
    return `channel:category:${guildId}:${type}`
  }

  private keyText(guildId: string, name: string): string {
    return `channel:text:${guildId}:${name}`
  }

  private keyVoice(guildId: string, name: string): string {
    return `channel:voice:${guildId}:${name}`
  }

  // ─── Cache helpers ────────────────────────────────────

  private async getCachedChannel<T>(
    guild: Guild,
    cacheKey: string,
    type: ChannelType,
    fallback: () => Promise<T>,
  ): Promise<T> {
    // Проверяем кеш
    const cached = await this.cache.get(cacheKey)
    if (cached) {
      const channel = guild.channels.cache.get(cached)
      if (channel && channel.type === type) {
        return channel as T
      }
      // Канал удалён — инвалидируем кеш
      await this.cache.del(cacheKey)
      this.logger.warn(`Cached channel ${cached} not found, invalidating cache`)
    }

    // Создаём/находим канал и кешируем ID
    const channel = await fallback()
    await this.cache.set(cacheKey, (channel as any).id, 3600) // 1 час
    return channel
  }

  async bossCategory(guild: Guild, client: Client, boss: { type: string }) {
    if (boss.type === 'custom')
      return this.findOrCreateCustomBossCategory(guild, client)
    if (boss.type === 'nobless')
      return this.findOrCreateNoblessCategory(guild, client)
    const name = boss.type === 'epic' ? 'epic' : 'raid'
    const names = name === 'epic' ? ['epic', 'epics', 'tod'] : ['raid', 'raids']
    const cacheKey = this.keyCategory(guild.id, name)
    return this.getCachedChannel<CategoryChannel>(
      guild,
      cacheKey,
      ChannelType.GuildCategory,
      async () => {
        let category = guild.channels.cache.find(
          (ch) =>
            ch.type === ChannelType.GuildCategory &&
            names.includes(ch.name.toLowerCase()),
        ) as CategoryChannel | undefined

        if (!category) {
          this.logger.log(`Creating '${name}' category on ${guild.name}`)
          category = await guild.channels.create({
            name,
            type: ChannelType.GuildCategory,
            permissionOverwrites: [
              {
                id: guild.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                ],
              },
              {
                id: client.user!.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.EmbedLinks,
                  PermissionFlagsBits.ManageChannels,
                ],
              },
            ],
          })
        }
        return category
      },
    )
  }

  // ─── Nobless category ─────────────────────────────────

  async findOrCreateNoblessCategory(
    guild: Guild,
    client: Client,
  ): Promise<CategoryChannel> {
    const cacheKey = this.keyCategory(guild.id, 'nobless')
    return this.getCachedChannel<CategoryChannel>(
      guild,
      cacheKey,
      ChannelType.GuildCategory,
      async () => {
        let category = guild.channels.cache.find(
          (ch) =>
            ch.type === ChannelType.GuildCategory &&
            ['subclass-nobless', 'nobless'].includes(ch.name.toLowerCase()),
        ) as CategoryChannel | undefined

        if (!category) {
          this.logger.log(
            `Creating 'subclass-nobless' category on ${guild.name}`,
          )
          category = await guild.channels.create({
            name: 'subclass-nobless',
            type: ChannelType.GuildCategory,
            permissionOverwrites: [
              {
                id: guild.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                ],
              },
              {
                id: client.user!.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.EmbedLinks,
                  PermissionFlagsBits.ManageChannels,
                ],
              },
            ],
          })
        }
        return category
      },
    )
  }

  // ─── Text channel ─────────────────────────────────────

  async findOrCreateTextChannel(
    guild: Guild,
    client: Client,
    channelName: string,
    category: CategoryChannel,
  ): Promise<TextChannel> {
    const cacheKey = this.keyText(guild.id, channelName)
    return this.getCachedChannel<TextChannel>(
      guild,
      cacheKey,
      ChannelType.GuildText,
      async () => {
        let channel = guild.channels.cache.find(
          (ch) => ch.type === ChannelType.GuildText && ch.name === channelName,
        ) as TextChannel | undefined

        if (!channel) {
          this.logger.log(
            `Creating text channel '${channelName}' on ${guild.name}`,
          )
          channel = await guild.channels.create({
            name: channelName,
            type: ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: [
              {
                id: guild.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                ],
              },
              {
                id: client.user!.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.EmbedLinks,
                ],
              },
            ],
          })
        }
        return channel
      },
    )
  }

  // ─── Voice channel ────────────────────────────────────

  async findOrCreateVoiceChannel(
    guild: Guild,
    client: Client,
    category: CategoryChannel,
  ): Promise<VoiceChannel> {
    const cacheKey = this.keyVoice(guild.id, 'TOD-Events')
    return this.getCachedChannel<VoiceChannel>(
      guild,
      cacheKey,
      ChannelType.GuildVoice,
      async () => {
        let channel = guild.channels.cache.find(
          (ch) =>
            ch.type === ChannelType.GuildVoice && ch.name === 'TOD-Events',
        ) as VoiceChannel | undefined

        if (!channel) {
          this.logger.log(
            `Creating voice channel 'TOD-Events' on ${guild.name}`,
          )
          channel = await guild.channels.create({
            name: 'TOD-Events',
            type: ChannelType.GuildVoice,
            parent: category.id,
            permissionOverwrites: [
              {
                id: guild.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.Connect,
                  PermissionFlagsBits.Speak,
                ],
                deny: [PermissionFlagsBits.SendMessages],
              },
              {
                id: client.user!.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.EmbedLinks,
                ],
              },
            ],
          })
        }
        return channel
      },
    )
  }

  // ─── Admin channel ────────────────────────────────────

  async createAdminChannel(guild: Guild, client: Client): Promise<TextChannel> {
    return guild.channels.create({
      name: 'bot-config',
      type: ChannelType.GuildText,
      topic: 'Канал для настройки бота (виден только администраторам)',
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: client.user!.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.ManageChannels,
          ],
        },
      ],
    })
  }

  // ─── Custom boss category ─────────────────────────────

  async findOrCreateCustomBossCategory(
    guild: Guild,
    client: Client,
  ): Promise<CategoryChannel> {
    const cacheKey = this.keyCategory(guild.id, 'custom-bosses')
    return this.getCachedChannel<CategoryChannel>(
      guild,
      cacheKey,
      ChannelType.GuildCategory,
      async () => {
        let category = guild.channels.cache.find(
          (ch) =>
            ch.type === ChannelType.GuildCategory &&
            ['custom-bosses', 'custom bosses'].includes(ch.name.toLowerCase()),
        ) as CategoryChannel | undefined

        if (!category) {
          this.logger.log(`Creating 'Custom-Bosses' category on ${guild.name}`)
          category = await guild.channels.create({
            name: 'Custom-Bosses',
            type: ChannelType.GuildCategory,
            permissionOverwrites: [
              {
                id: guild.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                ],
              },
              {
                id: client.user!.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.EmbedLinks,
                  PermissionFlagsBits.ManageChannels,
                ],
              },
            ],
          })
        }
        return category
      },
    )
  }
}
