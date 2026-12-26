// src/boss-list/custom-boss-list.service.ts
import { Injectable, Logger } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { InjectRepository } from '@nestjs/typeorm'
import * as crypto from 'crypto'
import * as dayjs from 'dayjs'
import * as utc from 'dayjs/plugin/utc'
import {
  ChannelType,
  Client,
  EmbedBuilder,
  PermissionFlagsBits,
  TextChannel,
} from 'discord.js'
import { IsNull, MoreThan, Repository } from 'typeorm'

import { RedisCacheService } from '../cache/redis-cache.service'
import { CustomBossService } from '../custom-boss/custom-boss.service'
import { GuildService } from '../guild/guild.service'
import { I18nService } from '../i18n/i18n.service'
import { KillLog } from '../kill-log/entities/kill-log.entity'

dayjs.extend(utc)

export enum BossStatus {
  DEAD = 'dead',
  IN_WINDOW = 'in_window',
  ALIVE = 'alive',
}

export interface BossStatusInfo {
  bossName: string
  displayName: string
  status: BossStatus
  windowStart: dayjs.Dayjs
  windowEnd: dayjs.Dayjs
  todTime: dayjs.Dayjs
  killedBy?: string
  drop?: string
}

// Стандартные epic боссы (исключаем из custom списка)
import { reserved } from '../common/game-presets'
@Injectable()
export class CustomBossListService {
  private readonly logger = new Logger(CustomBossListService.name)
  private readonly ALIVE_DISPLAY_HOURS = 12
  private isAutoUpdateRunning = false

  constructor(
    @InjectRepository(KillLog)
    private readonly killLogRepo: Repository<KillLog>,
    private readonly customBossService: CustomBossService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
    private readonly cache: RedisCacheService,
    private readonly client: Client,
  ) {}

  /**
   * Получить все кастомные боссы для гильдии
   */
  async getCustomBosses(guildId: string): Promise<BossStatusInfo[]> {
    const now = dayjs.utc()
    const cutoffTime = now.subtract(this.ALIVE_DISPLAY_HOURS, 'hours')

    // Сначала получаем список СУЩЕСТВУЮЩИХ кастомных боссов
    const hidden = new Set(
      (
        await this.killLogRepo.query(
          'SELECT boss_name FROM boss_pack WHERE guild_id=$1 AND disabled',
          [guildId],
        )
      ).map((b: { boss_name: string }) => b.boss_name),
    )
    const customBosses = (
      await this.customBossService.findByGuild(guildId)
    ).filter((b) => !hidden.has(b.bossName))
    const customBossNames = new Set(customBosses.map((b) => b.bossName))
    const displayNameMap = new Map(
      customBosses.map((b) => [b.bossName, b.displayName]),
    )

    // Если нет кастомных боссов — возвращаем пустой список
    if (customBossNames.size === 0) {
      return []
    }

    // Получаем логи
    const logs = await this.killLogRepo.find({
      where: {
        guildId,
        closedAt: IsNull(),
        windowEnd: MoreThan(cutoffTime.toDate()),
      },
      order: { windowStart: 'ASC' },
    })

    // Фильтруем: исключаем epic боссов И удалённых кастомных боссов
    const customLogs = logs.filter(
      (log) =>
        !reserved.has(log.bossName.toLowerCase()) &&
        customBossNames.has(log.bossName), // ← Только существующие боссы
    )

    // Группируем по боссам — берём последнюю запись
    const latestByBoss = new Map<string, KillLog>()
    for (const log of customLogs) {
      const existing = latestByBoss.get(log.bossName)
      if (!existing || dayjs(log.todUtc).isAfter(dayjs(existing.todUtc))) {
        latestByBoss.set(log.bossName, log)
      }
    }

    const result: BossStatusInfo[] = []

    for (const [bossName, log] of latestByBoss) {
      const windowStart = dayjs.utc(log.windowStart)
      const windowEnd = dayjs.utc(log.windowEnd)
      const todTime = dayjs.utc(log.todUtc)

      let status: BossStatus
      if (now.isBefore(windowStart)) {
        status = BossStatus.DEAD
      } else if (now.isBefore(windowEnd)) {
        status = BossStatus.IN_WINDOW
      } else {
        status = BossStatus.ALIVE
      }

      result.push({
        bossName,
        displayName: displayNameMap.get(bossName)!, // Теперь точно существует
        status,
        windowStart,
        windowEnd,
        todTime,
        killedBy: log.whoKilled,
        drop: log.dropResult,
      })
    }

    // Сортировка
    return result.sort((a, b) => {
      const order = {
        [BossStatus.IN_WINDOW]: 0,
        [BossStatus.DEAD]: 1,
        [BossStatus.ALIVE]: 2,
      }
      if (order[a.status] !== order[b.status]) {
        return order[a.status] - order[b.status]
      }
      return a.windowStart.valueOf() - b.windowStart.valueOf()
    })
  }

  /**
   * Cron задача для автоматического обновления списков боссов (каждые 5 минут)
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async autoUpdateCustomBossLists() {
    if (this.isAutoUpdateRunning) {
      this.logger.debug('Previous auto-update still running, skipping...')
      return
    }

    if (this.client.ws.status !== 0) {
      this.logger.debug('Discord not connected, skipping auto-update')
      return
    }

    this.isAutoUpdateRunning = true
    try {
      await this.processAllGuilds()
    } catch (error) {
      this.logger.error('Error in autoUpdateCustomBossLists:', error)
    } finally {
      this.isAutoUpdateRunning = false
    }
  }

  /**
   * Обработать все гильдии для автообновления
   */
  private async processAllGuilds(): Promise<void> {
    const guilds = this.client.guilds.cache
    this.logger.debug(
      `Auto-updating custom boss lists for ${guilds.size} guilds`,
    )

    for (const [guildId, guild] of guilds) {
      try {
        await this.autoUpdateGuildList(guildId)
        // Небольшая задержка для избежания rate limits
        await new Promise((resolve) => setTimeout(resolve, 100))
      } catch (error) {
        this.logger.error(`Failed to auto-update guild ${guild.name}:`, error)
      }
    }
  }

  /**
   * Автообновление списка для одной гильдии
   */
  private async autoUpdateGuildList(guildId: string): Promise<void> {
    const bosses = await this.getCustomBosses(guildId)
    if (bosses.length === 0) return

    // 3. Проверка изменений
    const hasChanges = await this.hasStatusChanges(guildId, bosses)
    if (!hasChanges) return

    // 4. Поиск канала
    const guild = this.client.guilds.cache.get(guildId)
    if (!guild) return

    const channel = guild.channels.cache.find(
      (ch) => ch.type === ChannelType.GuildText && ch.name === 'custom-bosses',
    ) as TextChannel | undefined

    if (!channel) {
      // Канал не найден - очищаем кэш
      await this.cache.del(`custom-boss-list:${guildId}`)
      await this.cache.del(`custom-boss-list-hash:${guildId}`)
      return
    }

    // 5. Обновление в режиме edit
    await this.refreshChannel(channel, this.client, guildId, 'edit')
    this.logger.log(`Auto-updated custom boss list for guild ${guild.name}`)
  }

  /**
   * Построить embed со списком
   */
  async buildEmbed(
    guildId: string,
    options?: {
      lastUpdatedBy?: string // User ID для тега
      isManualUpdate?: boolean // true если через /tod
    },
  ): Promise<EmbedBuilder> {
    const lang = await this.guildService.getLanguage(guildId)
    const t = this.i18n.t(lang)
    const bosses = await this.getCustomBosses(guildId)

    // Формируем footer
    let footerText: string = t.bossListFooter
    if (options?.lastUpdatedBy) {
      const updateType =
        lang === 'ru'
          ? options.isManualUpdate
            ? 'Обновлено'
            : 'Автообновление'
          : options.isManualUpdate
            ? 'Updated'
            : 'Auto-updated'
      // Получаем пользователя из Discord
      try {
        const guild = this.client.guilds.cache.get(guildId)
        if (guild) {
          const member = await guild.members.fetch(options.lastUpdatedBy)
          // Используем displayName (серверное имя) как в команде tod
          const userName = member.displayName
          footerText = `${updateType} · ${userName}`
        }
      } catch (error) {
        // Если не удалось получить пользователя, показываем только тип обновления
        footerText = `${updateType}`
      }
    }

    const embed = new EmbedBuilder()
      .setTitle(t.customBossListTitle)
      .setColor(0x9b59b6)
      .setTimestamp()
      .setFooter({ text: footerText })

    if (bosses.length === 0) {
      embed.setDescription(t.bossListEmpty)
      return embed
    }

    const inWindow = bosses.filter((b) => b.status === BossStatus.IN_WINDOW)
    const dead = bosses.filter((b) => b.status === BossStatus.DEAD)
    const alive = bosses.filter((b) => b.status === BossStatus.ALIVE)

    // 🟡 IN WINDOW
    if (inWindow.length > 0) {
      const lines = inWindow.map((b) => {
        const startTs = Math.floor(b.windowStart.valueOf() / 1000)
        const endTs = Math.floor(b.windowEnd.valueOf() / 1000)
        const parts = [
          `⚔️ **${b.displayName}**`,
          `┣ ${lang === 'ru' ? 'Окно' : 'Window'}: <t:${startTs}:R> → <t:${endTs}:t>`,
        ]
        if (b.killedBy)
          parts.push(
            `┗ ${lang === 'ru' ? 'Убили' : 'Killed by'}: ${b.killedBy}`,
          )
        return parts.join('\n')
      })

      embed.addFields({
        name: t.bossListInWindow,
        value: lines.join('\n\n').slice(0, 1024),
        inline: false,
      })
    }

    // 🔴 DEAD
    if (dead.length > 0) {
      const lines = dead.map((b) => {
        const startTs = Math.floor(b.windowStart.valueOf() / 1000)
        const todTs = Math.floor(b.todTime.valueOf() / 1000)
        const parts = [
          `💀 **${b.displayName}**`,
          `┣ ${lang === 'ru' ? 'Респаун' : 'Spawn'}: <t:${startTs}:R>`,
          `┣ ${lang === 'ru' ? 'Убит' : 'Killed'}: <t:${todTs}:R>`,
        ]
        if (b.killedBy)
          parts.push(`┗ ${lang === 'ru' ? 'Убили' : 'By'}: ${b.killedBy}`)
        return parts.join('\n')
      })

      embed.addFields({
        name: t.bossListDead,
        value: lines.join('\n\n').slice(0, 1024),
        inline: false,
      })
    }

    // 🟢 ALIVE
    if (alive.length > 0) {
      const lines = alive.map((b) => {
        const endTs = Math.floor(b.windowEnd.valueOf() / 1000)
        return `✅ **${b.displayName}**\n┗ ${lang === 'ru' ? 'Окно закрыто' : 'Window closed'}: <t:${endTs}:R>`
      })

      embed.addFields({
        name: t.bossListAlive,
        value: lines.join('\n\n').slice(0, 1024),
        inline: false,
      })
    }

    return embed
  }

  /**
   * Вычислить хеш состояния боссов для определения изменений
   */
  private calculateHash(bosses: BossStatusInfo[]): string {
    const data = bosses.map((b) => ({
      name: b.bossName,
      status: b.status,
      windowStart: b.windowStart.valueOf(),
      windowEnd: b.windowEnd.valueOf(),
    }))

    return crypto
      .createHash('sha256')
      .update(JSON.stringify(data))
      .digest('hex')
  }

  /**
   * Проверить, изменились ли статусы боссов
   */
  private async hasStatusChanges(
    guildId: string,
    bosses: BossStatusInfo[],
  ): Promise<boolean> {
    const currentHash = this.calculateHash(bosses)
    const previousHash = await this.cache.get(
      `custom-boss-list-hash:${guildId}`,
    )

    if (!previousHash) {
      // Первый запуск - сохраняем хеш
      await this.cache.set(
        `custom-boss-list-hash:${guildId}`,
        currentHash,
        86400,
      )
      return false
    }

    if (currentHash !== previousHash) {
      // Есть изменения - обновляем хеш
      await this.cache.set(
        `custom-boss-list-hash:${guildId}`,
        currentHash,
        86400,
      )
      return true
    }

    return false
  }

  /**
   * Обновить список боссов в канале
   * @param mode 'force' - удалить и создать новое (при /tod), 'edit' - редактировать существующее (автообновление)
   * @param userId - ID пользователя который вызвал обновление (для тега)
   */
  async refreshChannel(
    channel: TextChannel,
    client: Client,
    guildId: string,
    mode: 'force' | 'edit' = 'force',
    userId?: string,
  ): Promise<void> {
    try {
      const perms = channel.permissionsFor(client.user!)
      if (
        !perms?.has([
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.ReadMessageHistory,
        ])
      ) {
        this.logger.warn(
          `Missing permissions in ${channel.name}, removing from cache`,
        )
        await this.cache.del(`custom-boss-list:${guildId}`)
        await this.cache.del(`custom-boss-list-hash:${guildId}`)
        await this.cache.del(`custom-boss-list-user:${guildId}`)
        return
      }

      // Получаем ID последнего пользователя из кэша или используем переданный
      let lastUserId = userId
      if (!lastUserId && mode === 'edit') {
        // При автообновлении берём из кэша
        lastUserId =
          (await this.cache.get(`custom-boss-list-user:${guildId}`)) ||
          undefined
      }

      // Сохраняем userId в кэш если это force режим
      if (mode === 'force' && userId) {
        await this.cache.set(`custom-boss-list-user:${guildId}`, userId, 86400)
      }

      const embed = await this.buildEmbed(guildId, {
        lastUpdatedBy: lastUserId,
        isManualUpdate: mode === 'force',
      })

      if (mode === 'edit') {
        await this.updateExistingMessage(guildId, channel, embed)
      } else {
        await this.forceRefresh(guildId, channel, client, embed)
      }

      this.logger.log(
        `Refreshed custom boss list in ${channel.name} (mode: ${mode})`,
      )
    } catch (error) {
      this.logger.error(
        `Failed to refresh channel #${channel.name} (guild: ${guildId}): ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  /**
   * Принудительное обновление - удаление старых сообщений и создание нового
   */
  private async forceRefresh(
    guildId: string,
    channel: TextChannel,
    client: Client,
    embed: EmbedBuilder,
  ): Promise<void> {
    // Удаляем все сообщения бота
    const messages = await channel.messages.fetch({ limit: 100 })
    const botMessages = messages.filter((m) => m.author.id === client.user!.id)

    if (botMessages.size > 0) {
      const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000
      const deletable = botMessages.filter(
        (m) => m.createdTimestamp > twoWeeksAgo,
      )
      const old = botMessages.filter((m) => m.createdTimestamp <= twoWeeksAgo)

      if (deletable.size > 0) {
        await channel.bulkDelete(deletable).catch(() => {})
      }

      for (const [, msg] of old) {
        await msg.delete().catch(() => {})
      }

      this.logger.debug(
        `Deleted ${botMessages.size} messages in ${channel.name}`,
      )
    }

    // Отправляем новое сообщение
    const message = await channel.send({ embeds: [embed] })

    // Сохраняем ID в Redis
    await this.cache.set(
      `custom-boss-list:${guildId}`,
      `${channel.id}:${message.id}`,
      86400, // TTL 24 часа
    )
  }

  /**
   * Редактирование существующего сообщения (для автообновления)
   */
  private async updateExistingMessage(
    guildId: string,
    channel: TextChannel,
    embed: EmbedBuilder,
  ): Promise<void> {
    const stored = await this.cache.get(`custom-boss-list:${guildId}`)

    if (!stored) {
      // Первый запуск - отправляем новое
      this.logger.debug(`No cached message for guild ${guildId}, sending new`)
      const message = await channel.send({ embeds: [embed] })
      await this.cache.set(
        `custom-boss-list:${guildId}`,
        `${channel.id}:${message.id}`,
        86400,
      )
      return
    }

    const [cachedChannelId, messageId] = stored.split(':')

    if (cachedChannelId !== channel.id) {
      // Канал изменился - отправляем новое
      this.logger.warn(
        `Channel mismatch: cached ${cachedChannelId}, current ${channel.id}. Sending new.`,
      )
      const message = await channel.send({ embeds: [embed] })
      await this.cache.set(
        `custom-boss-list:${guildId}`,
        `${channel.id}:${message.id}`,
        86400,
      )
      return
    }

    try {
      // Пытаемся найти и отредактировать
      const message = await channel.messages.fetch(messageId)
      await message.edit({ embeds: [embed] })
      this.logger.debug(`Edited message ${messageId} in ${channel.name}`)
    } catch (error) {
      // Сообщение не найдено - отправляем новое
      this.logger.warn(`Message ${messageId} not found, sending new`)
      const message = await channel.send({ embeds: [embed] })
      await this.cache.set(
        `custom-boss-list:${guildId}`,
        `${channel.id}:${message.id}`,
        86400,
      )
    }
  }
}
