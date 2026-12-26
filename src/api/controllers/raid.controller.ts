import { FileInterceptor } from '@nestjs/platform-express'
import { limit, saveImage } from '../../common/profile'
import {
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Put,
  Post,
  Body,
  UseGuards,
  ServiceUnavailableException,
} from '@nestjs/common'
import { Client } from 'discord.js'
import { DataSource } from 'typeorm'
import { GuildService } from '../../guild/guild.service'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { GuildOwnerGuard } from '../guards/guild-owner.guard'
import { GuildTelegramDto, PresetDto } from '../dto'
import { TelegramService } from '../../telegram/telegram.service'
import { RedisCacheService } from '../../cache/redis-cache.service'

@Controller('api/guilds/:guildId')
@UseGuards(SessionAuthGuard, GuildOwnerGuard)
export class RaidController {
  constructor(
    private db: DataSource,
    private guilds: GuildService,
    private client: Client,
    private telegram: TelegramService,
    private cache: RedisCacheService,
  ) {}
  @Post('bosses/:bossName/image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: limit, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Param('guildId') id: string,
    @Param('bossName') name: string,
    @UploadedFile() file?: { buffer: Buffer; mimetype: string },
  ) {
    if (!file || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(name))
      throw new BadRequestException()
    return { imageUrl: await saveImage(id, file.buffer, file.mimetype) }
  }
  @Get('roles')
  roles(@Param('guildId') id: string) {
    return (
      this.client.guilds.cache
        .get(id)
        ?.roles.cache.filter((r) => !r.managed && r.id !== id)
        .map(({ id, name }) => ({ id, name })) ?? []
    )
  }
  @Put('preset')
  async preset(@Param('guildId') id: string, @Body() dto: PresetDto) {
    await this.guilds.findOrCreate(
      id,
      this.client.guilds.cache.get(id)?.name ?? '',
    )
    await this.guilds.update(id, dto)
    await this.cache.invalidateGuild(id)
    return dto
  }
  @Put('telegram')
  async link(@Param('guildId') id: string, @Body() dto: GuildTelegramDto) {
    await this.guilds.findOrCreate(
      id,
      this.client.guilds.cache.get(id)?.name ?? '',
    )
    await this.guilds.update(id, {
      telegramChatId: dto.telegramChatId,
      telegramThreadId: dto.telegramChatId
        ? (dto.telegramThreadId ?? null)
        : null,
    })
    return { success: true }
  }
  @Post('telegram/test')
  async test(@Param('guildId') id: string) {
    const cfg = await this.guilds.findOrCreate(id, '')
    if (!cfg.telegramChatId) throw new BadRequestException()
    if (
      !(await this.telegram.clan(
        cfg,
        'MMO Raid Tracker · ' +
          (cfg.language === 'ru' ? 'Связь установлена' : 'Connected'),
      ))
    )
      throw new ServiceUnavailableException('Telegram unavailable')
    return { success: true }
  }
  @Get('attendance')
  async attendance(
    @Param('guildId') id: string,
    @Query('period') period = '30d',
  ) {
    if (!['7d', '30d', 'all'].includes(period)) throw new BadRequestException()
    const since =
      period === 'all'
        ? new Date(0)
        : new Date(Date.now() - parseInt(period) * 86400000)
    return this.db.query(
      `
 WITH sessions AS (
 SELECT id FROM kill_logs WHERE undone_at IS NULL AND guild_id=$1 AND window_end>window_start AND window_start-interval '15 minutes' BETWEEN $2 AND now()
 AND (closed_at IS NULL OR closed_at >= window_start-interval '15 minutes')
 ), events AS (
 SELECT user_id,user_tag,checked_in_at AS ts,1 AS visit,0 AS report FROM raid_attendances
 WHERE guild_id=$1 AND kill_log_id IN (SELECT id FROM sessions)
 UNION ALL SELECT reported_by_id,reported_by_tag,created_at,0,1 FROM kill_logs WHERE undone_at IS NULL AND guild_id=$1 AND who_killed<>'Scheduled' AND created_at >= $2
 )
 SELECT user_id AS id,(array_agg(user_tag ORDER BY ts DESC))[1] AS player,
 sum(visit)::int AS visits,sum(report)::int AS reports,
 coalesce(round(100.0*sum(visit)/nullif((SELECT count(*) FROM sessions),0),1),0)::float AS percent
 FROM events GROUP BY user_id ORDER BY visits DESC,reports DESC,player`,
      [id, since],
    )
  }
}
