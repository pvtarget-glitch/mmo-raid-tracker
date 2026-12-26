import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common'
import { DataSource } from 'typeorm'
import { Client } from 'discord.js'
import { version } from '../../common/version'
import { RedisCacheService } from '../../cache/redis-cache.service'
@Controller('api')
export class ReadinessController {
  constructor(
    private db: DataSource,
    private client: Client,
    private cache: RedisCacheService,
  ) {}
  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async ready() {
    if (!this.client.isReady() || !(await this.cache.healthy())) throw new ServiceUnavailableException()
    try {
      await this.db.query('SELECT 1')
    } catch {
      throw new ServiceUnavailableException()
    }
    return { status: 'ready', version }
  }
}
