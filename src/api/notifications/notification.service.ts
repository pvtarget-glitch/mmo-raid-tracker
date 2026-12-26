import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Client, EmbedBuilder, ChannelType, TextChannel } from 'discord.js'
import { AdminNotification } from './entities/admin-notification.entity'

const TYPE_COLORS: Record<string, number> = {
  info: 0x3498db,
  warning: 0xf39c12,
  maintenance: 0xe74c3c,
  update: 0x2ecc71,
}

const TYPE_EMOJI: Record<string, string> = {
  info: 'ℹ️',
  warning: '⚠️',
  maintenance: '🔧',
  update: '🚀',
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name)

  constructor(
    @InjectRepository(AdminNotification)
    private readonly repo: Repository<AdminNotification>,
    private readonly client: Client,
  ) {}

  /**
   * Отправить уведомление во все (или конкретные) гильдии.
   * Ищет канал bot-notifications, если нет — создаёт.
   */
  async send(params: {
    title: string
    message: string
    type: string
    sentById: string
    sentByTag: string
    guildIds?: string[]
    userIds?: string[]
  }): Promise<AdminNotification> {
    const { title, message, type, sentById, sentByTag, guildIds, userIds } =
      params

    const embed = new EmbedBuilder()
      .setTitle(`${TYPE_EMOJI[type] || 'ℹ️'} ${title}`.slice(0, 256))
      .setDescription(message)
      .setColor(TYPE_COLORS[type] || 0x3498db)
      .setTimestamp()
      .setFooter({ text: `MMO Raid Tracker • ${type.toUpperCase()}` })

    // Определяем целевые гильдии
    let guilds = [...this.client.guilds.cache.values()]
    if (guildIds !== undefined) {
      guilds = guilds.filter((g) => guildIds.includes(g.id))
    }

    // Добавляем упоминания пользователей если указаны
    const mentionStr =
      userIds && userIds.length > 0
        ? userIds.map((id) => `<@${id}>`).join(' ')
        : ''

    let reached = 0

    for (const guild of guilds) {
      try {
        // Ищем канал bot-notifications
        let channel = guild.channels.cache.find(
          (ch) =>
            ch.type === ChannelType.GuildText &&
            ch.name === 'bot-notifications',
        ) as TextChannel | undefined

        // Если нет — создаём приватный для админов
        if (!channel) {
          channel = await guild.channels.create({
            name: 'bot-notifications',
            type: ChannelType.GuildText,
            topic: 'Bot notifications & announcements',
            permissionOverwrites: [
              { id: guild.id, deny: ['ViewChannel'] },
              {
                id: this.client.user!.id,
                allow: ['ViewChannel', 'SendMessages', 'EmbedLinks'],
              },
            ],
          })
        }

        const sendPayload: import('discord.js').MessageCreateOptions = {
          embeds: [embed],
          allowedMentions: { parse: [], users: userIds ?? [] },
        }
        if (mentionStr) sendPayload.content = mentionStr

        await channel.send(sendPayload)
        reached++
      } catch (err) {
        this.logger.warn(
          `Failed to send notification to guild ${guild.name}: ${err}`,
        )
      }
    }

    // Сохраняем запись
    const entity = this.repo.create({
      guildId: guildIds?.length === 1 ? guildIds[0] : null,
      title,
      message,
      type,
      sentById,
      sentByTag,
      guildsReached: reached,
    })
    const saved = await this.repo.save(entity)
    this.logger.log(`Notification "${title}" sent to ${reached} guilds`)
    return saved
  }

  async getRecent(limit = 20): Promise<AdminNotification[]> {
    return this.repo.find({ order: { createdAt: 'DESC' }, take: limit })
  }
}
