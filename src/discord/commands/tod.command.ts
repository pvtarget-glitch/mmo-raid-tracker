import { raidWindow } from '../../common/plan'
import { ConflictException, UseInterceptors } from '@nestjs/common'
import { RaidAutocomplete } from './raid.autocomplete'
import { Injectable, Logger, UseGuards } from '@nestjs/common'
import * as dayjs from 'dayjs'
import * as utc from 'dayjs/plugin/utc'
import {
  Client,
  PermissionFlagsBits,
  GuildScheduledEventStatus,
} from 'discord.js'
import { eventCover } from '../helpers/event-cover'
import { Context, Options, SlashCommand, SlashCommandContext } from 'necord'

import { BossService } from '../../boss/boss.service'
import { GuildService } from '../../guild/guild.service'
import { I18nService } from '../../i18n/i18n.service'
import { KillLogService } from '../../kill-log/kill-log.service'
import { applyProfile, buildTodEmbed } from '../embeds/embed-builders'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'
import { ChannelHelper } from '../helpers/channel.helper'
import { TodOptionsDto } from './dto/tod-options.dto'

dayjs.extend(utc)

@Injectable()
@UseGuards(CommandEnabledGuard)
export class TodCommand {
  private readonly logger = new Logger(TodCommand.name)

  constructor(
    private readonly bossService: BossService,
    private readonly killLogService: KillLogService,
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
    private readonly channelHelper: ChannelHelper,
    private readonly client: Client,
  ) {}

  @SlashCommand({
    name: 'tod',
    description: 'Record a boss kill and calculate the next spawn window',
  })
  @UseInterceptors(RaidAutocomplete)
  async handle(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: TodOptionsDto,
  ) {
    // deferReply первым делом — максимум времени на сетевой запрос
    try {
      const start = Date.now()
      await Promise.race([
        interaction.deferReply({ flags: 64 }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('deferReply timeout')), 2800),
        ),
      ])
      this.logger.debug(`deferReply took ${Date.now() - start}ms`)
    } catch (err) {
      if (
        (err instanceof Error && 'code' in err && err.code === 10062) ||
        (err instanceof Error ? err.message : String(err)) ===
          'deferReply timeout'
      ) {
        this.logger.warn(
          `Interaction expired for ${options.bossName}, skipping. Age: ${Date.now() - interaction.createdTimestamp}ms`,
        )
        return
      }
      throw err
    }

    const guild = interaction.guild!
    const { bossName, whoKilled, drop, additionalTimer } = options
    const offsetMinutes = Math.trunc(Math.abs(additionalTimer ?? 0))

    // Получаем язык заранее чтобы t был доступен в catch
    let recorded = false
    const lang = await this.guildService.getLanguage(guild.id)
    const t = this.i18n.t(lang)

    try {
      if (!(await this.killLogService.allowed(interaction, 2))) {
        await interaction.editReply(t.raidDenied)
        return
      }
      const settings = (await this.bossService.getGuildBossPool(guild.id)).find(
        (b) => b.bossName === bossName,
      )
      if (!settings || (settings.trackDrop && !drop?.trim())) {
        await interaction.editReply(
          !settings
            ? t.error
            : (lang === 'ru' ? 'Укажите дроп: ' : 'Enter loot: ') +
                settings.dropLabel,
        )
        return
      }
      const now = dayjs.utc().subtract(offsetMinutes, 'minutes')
      const w = raidWindow(settings, now.toDate())
      const windowStart = dayjs.utc(w.windowStart),
        windowEnd = dayjs.utc(w.windowEnd)

      const utcTod = now.format('ddd, D MMM YYYY HH:mm [UTC]')
      const utcStart = windowStart.format('ddd, D MMM YYYY HH:mm [UTC]')

      await this.killLogService.create({
        guildId: guild.id,
        guildName: guild.name,
        bossName,
        whoKilled,
        dropResult: settings.trackDrop ? (drop ?? '').trim() : '',
        respawnHours: settings.respawnHours,
        todUtc: now.toDate(),
        windowStart: windowStart.toDate(),
        windowEnd: windowEnd.toDate(),
        offsetMinutes,
        reportedById: interaction.user.id,
        reportedByTag: interaction.user.tag,
      })

      recorded = true
      const embed = buildTodEmbed(t, {
        bossName: settings.displayName,
        whoKill: whoKilled,
        reporterMention: `${interaction.user}`,
        utcTod,
        offsetMinutes,
        respawnHours: settings.respawnHours,
        utcWindowStart: utcStart,
        localTodTimestamp: Math.floor(now.valueOf() / 1000),
        localStartTimestamp: Math.floor(windowStart.valueOf() / 1000),
        localEndTimestamp: Math.floor(windowEnd.valueOf() / 1000),
        drop: settings.trackDrop ? (drop ?? '') : '',
        dropLabel: settings.dropLabel,
      })

      if (!windowEnd.isAfter(windowStart)) {
        embed.spliceFields(3, 4, {
          name: lang === 'ru' ? 'Расписание' : 'Schedule',
          value: lang === 'ru' ? 'Нет следующих дат' : 'No further dates',
        })
      } else if (settings.plan && settings.plan.mode !== 'interval') {
        embed.spliceFields(3, 1)
      }
      applyProfile(embed, settings, lang === 'ru', guild.id)
      const category = await this.channelHelper.bossCategory(
        guild,
        this.client,
        settings,
      )
      // Параллельно получаем text и voice каналы
      const [textChannel, voiceChannel] = await Promise.all([
        this.channelHelper.findOrCreateTextChannel(
          guild,
          this.client,
          bossName,
          category,
        ),
        this.channelHelper.findOrCreateVoiceChannel(
          guild,
          this.client,
          category,
        ),
      ])

      if (
        textChannel
          .permissionsFor(this.client.user!)
          ?.has([
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
          ])
      ) {
        await textChannel.send({ embeds: [embed] })
      }

      try {
        if (
          windowStart.isAfter(dayjs.utc()) &&
          windowEnd.isAfter(windowStart)
        ) {
          await this.manageEvent(
            guild,
            bossName,
            windowStart,
            windowEnd,
            voiceChannel,
            settings.imageUrl,
          )
          this.logger.log(
            `Scheduled event for ${bossName.toUpperCase()} synchronized`,
          )
        }
      } catch (eventError) {
        this.logger.warn(
          `Scheduled event skipped: ${eventError instanceof Error ? eventError.message : String(eventError)}`,
        )
      }

      await interaction.editReply({
        content: t.todProcessed(settings.displayName),
      })
    } catch (error) {
      if (error instanceof ConflictException) {
        await interaction.editReply(
          lang === 'ru'
            ? 'Повторный или более ранний отчёт отклонён.'
            : 'Duplicate or earlier report rejected.',
        )
        return
      }
      this.logger.error('TOD command error details:', {
        error: error instanceof Error ? error.message : String(error),
        code:
          error instanceof Error && 'code' in error ? error.code : undefined,
        stack: error instanceof Error ? error.stack : undefined,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        bossName: options.bossName,
      })
      await interaction.editReply({
        content: recorded
          ? lang === 'ru'
            ? 'Запись сохранена. Проверьте права бота в канале.'
            : 'Recorded. Check the bot channel permissions.'
          : t.error,
      })
    }

    setTimeout(() => interaction.deleteReply().catch(() => {}), 3000)
  }

  private async manageEvent(
    guild: any,
    bossName: string,
    start: dayjs.Dayjs,
    end: dayjs.Dayjs,
    voiceChannel: any,
    imageUrl?: string | null,
  ) {
    const eventName = bossName.toUpperCase()
    const events = await guild.scheduledEvents.fetch()
    const existing = events.find(
      (e: any) =>
        e.name === eventName &&
        e.creatorId === this.client.user?.id &&
        e.status === GuildScheduledEventStatus.Scheduled,
    )

    const image = await eventCover(guild.id, bossName, imageUrl)
    const safeEnd = end.isAfter(start) ? end : start.add(1, 'hour')

    const eventParams: any = {
      name: eventName,
      scheduledStartTime: start.toDate(),
      scheduledEndTime: safeEnd.toDate(),
      privacyLevel: 2,
      entityType: 2,
      channel: voiceChannel,
      description:
        (await this.guildService.getLanguage(guild.id)) === 'ru'
          ? `Окно спавна ${eventName}`
          : `${eventName} spawn window start.`,
      ...(image && { image }),
    }

    if (existing) await existing.edit(eventParams)
    else await guild.scheduledEvents.create(eventParams)
  }
}
