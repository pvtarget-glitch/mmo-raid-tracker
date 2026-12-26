import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { SettingsLog, SettingsAction } from './entities/settings-log.entity'

@Injectable()
export class SettingsLogService {
  private readonly logger = new Logger(SettingsLogService.name)

  constructor(
    @InjectRepository(SettingsLog)
    private readonly repo: Repository<SettingsLog>,
  ) {}

  async log(params: {
    guildId: string
    guildName: string
    action: SettingsAction
    targetBoss: string
    oldValues?: Record<string, any> | null
    newValues?: Record<string, any> | null
    userId: string
    userTag: string
  }): Promise<SettingsLog> {
    const entity = this.repo.create({
      ...params,
      oldValues: params.oldValues ?? null,
      newValues: params.newValues ?? null,
    })
    const saved = await this.repo.save(entity)
    this.logger.log(
      `[Audit] ${params.action}: ${params.targetBoss} by ${params.userTag} on ${params.guildName}`,
    )
    return saved
  }

  /** Последние N записей аудита для гильдии */
  async getRecentByGuild(guildId: string, limit = 20): Promise<SettingsLog[]> {
    return this.repo.find({
      where: { guildId },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }

  /** Аудит по конкретному боссу */
  async getByBoss(
    guildId: string,
    bossName: string,
    limit = 10,
  ): Promise<SettingsLog[]> {
    return this.repo.find({
      where: { guildId, targetBoss: bossName },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }
}
