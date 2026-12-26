import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { RedisCacheService } from '../cache/redis-cache.service'
import { GuildConfig } from './entities/guild-config.entity'

@Injectable()
export class GuildService {
  private readonly logger = new Logger(GuildService.name)

  constructor(
    @InjectRepository(GuildConfig)
    private readonly repo: Repository<GuildConfig>,
    private readonly cacheService: RedisCacheService,
  ) {}

  async findOrCreate(guildId: string, guildName: string): Promise<GuildConfig> {
    let config = await this.repo.findOne({ where: { guildId } })
    if (!config) {
      config = this.repo.create({ guildId, guildName })
      config = await this.repo.save(config)
      this.logger.log(`Guild config created: ${guildName} (${guildId})`)
    }
    return config
  }

  async update(
    guildId: string,
    partial: Partial<GuildConfig>,
  ): Promise<GuildConfig> {
    await this.repo.update({ guildId }, partial)
    return this.repo.findOneOrFail({ where: { guildId } })
  }

  async remove(guildId: string): Promise<void> {
    await this.repo.delete({ guildId })
    await this.cacheService.del('stats:overview')
    await this.cacheService.del(`guild:lang:${guildId}`)
    this.logger.log(`Guild config removed: ${guildId}`)
  }

  /** Получить язык гильдии (default: 'en') */
  async getLanguage(guildId: string): Promise<'en' | 'ru'> {
    const cacheKey = `guild:lang:${guildId}`

    const cached = await this.cacheService.get(cacheKey)
    if (cached !== null) {
      return cached as 'en' | 'ru'
    }

    const config = await this.repo.findOne({
      where: { guildId },
      select: ['language'],
    })

    const lang = (config?.language as 'en' | 'ru') ?? 'en'
    await this.cacheService.set(cacheKey, lang, 300) // 5 минут
    return lang
  }

  /** Установить язык */
  async setLanguage(guildId: string, language: 'en' | 'ru'): Promise<void> {
    await this.repo.update({ guildId }, { language })
    await this.cacheService.del(`guild:lang:${guildId}`)
  }
}
