import {
  Controller,
  Get,
  Query,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  BadRequestException,
} from '@nestjs/common'
import { SessionAuthGuard } from '../api/guards/session-auth.guard'
import { BotOwnerGuard } from '../api/guards/bot-owner.guard'
import { LogsService, LogSource, LogLevel } from './logs.service'

@Controller('api/logs')
@UseGuards(SessionAuthGuard, BotOwnerGuard)
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  @Get()
  async getLogs(
    @Query('source') source: LogSource = 'bot',
    @Query('level') level: LogLevel = 'all',
    @Query('limit', new DefaultValuePipe(200), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Query('search') search?: string,
  ) {
    if (!['bot','postgres','redis'].includes(source) || !['all','error','warn','log','verbose','debug'].includes(level) ||
        !Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(offset) || offset < 0 || offset > 20000 ||
        (search && (typeof search !== 'string' || search.length > 200))) throw new BadRequestException('Invalid log query')
    const safeLimit = Math.min(limit, 500)
    return this.logsService.getLogs({
      source,
      level,
      limit: safeLimit,
      offset,
      search,
    })
  }
}
