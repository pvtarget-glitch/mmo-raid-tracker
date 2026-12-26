import {
  Controller,
  Get,
  Put,
  UseGuards,
  Req,
  Param,
  BadRequestException,
} from '@nestjs/common'
import { Client } from 'discord.js'
import { DataSource } from 'typeorm'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { BotOwnerGuard } from '../guards/bot-owner.guard'
import { RedisCacheService } from '../../cache/redis-cache.service'
import { TelegramService } from '../../telegram/telegram.service'
@Controller('api/maintenance')
@UseGuards(SessionAuthGuard, BotOwnerGuard)
export class MaintenanceController {
  constructor(
    private db: DataSource,
    private client: Client,
    private redis: RedisCacheService,
    private telegram: TelegramService,
  ) {}
  @Get() async health() {
    const [jobs, redis, telegram] = await Promise.all([
      this.db
        .query('SELECT kind,state,requested_at FROM maintenance')
        .catch(() => null),
      this.redis.healthy(),
      this.telegram.healthy(),
    ])
    return {
      services: {
        PostgreSQL: !!jobs,
        Redis: redis,
        Discord: this.client.isReady(),
        Telegram: telegram,
      },
      jobs: jobs ?? [],
    }
  }
  @Put(':kind') async queue(
    @Param('kind') kind: string,
    @Req() req: { user: { sub: string } },
  ) {
    if (!['backup', 'update'].includes(kind)) throw new BadRequestException()
    await this.db.query(
      `INSERT INTO maintenance(kind,actor) VALUES($1,$2) ON CONFLICT(kind) DO UPDATE SET requested_at=now(),actor=$2,state='pending' WHERE maintenance.state NOT IN ('running','pending') OR maintenance.requested_at<now()-interval '1 day'`,
      [kind, req.user.sub],
    )
    return { kind }
  }
}
