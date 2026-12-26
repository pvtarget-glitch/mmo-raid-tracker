import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common'
import { DataSource } from 'typeorm'
import { Client } from 'discord.js'
import { version } from '../../common/version'
import { SetupConfigService } from '../../setup/setup-config.service'
import { RedisCacheService } from '../../cache/redis-cache.service'
@Controller('api')
export class ReadinessController {
  constructor(
    private db: DataSource,
    private client: Client,
    private cache: RedisCacheService,
    private setup: SetupConfigService,
  ) {}
  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async ready() {
    if (!(await this.cache.healthy())) throw new ServiceUnavailableException()
    try {
      await this.db.query('SELECT 1')
    } catch {
      throw new ServiceUnavailableException()
    }
    if (!this.setup.completed) return { status: 'setup-required', version }
    if (!this.client.isReady()) throw new ServiceUnavailableException('Discord gateway not ready')
    return { status: 'ready', version }
  }
}
