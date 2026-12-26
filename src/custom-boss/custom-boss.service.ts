// src/custom-boss/custom-boss.service.ts
import { KillLogService } from '../kill-log/kill-log.service'
import { reserved } from '../common/game-presets'
import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CustomBoss } from './entities/custom-boss.entity'

@Injectable()
export class CustomBossService {
  private readonly logger = new Logger(CustomBossService.name)

  constructor(
    @InjectRepository(CustomBoss)
    private readonly repo: Repository<CustomBoss>,
    private readonly killLogService: KillLogService,
  ) {}

  async create(
    params: import('../common/profile').Profile & {
      guildId: string
      bossName: string
      displayName: string
      respawnHours: number
      spawnWindowHours: number
      createdById: string
      createdByTag: string
      mentionRoleId?: string | null
      trackDrop?: boolean
      dropLabel?: string
    },
  ): Promise<CustomBoss> {
    if (
      reserved.has(params.bossName) ||
      !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(params.bossName) ||
      ['boss-timers', 'bot-config', 'custom-bosses'].includes(params.bossName)
    )
      throw new BadRequestException('Invalid or reserved name')
    this.validate(params)
    const entity = this.repo.create(params)
    const saved = await this.repo.save(entity)
    this.logger.log(
      `Custom boss created: ${params.displayName} on guild ${params.guildId}`,
    )
    return saved
  }

  private validate(p: Partial<CustomBoss>) {
    if (
      (p.displayName !== undefined &&
        (!p.displayName.trim() || p.displayName.length > 128)) ||
      (p.respawnHours !== undefined &&
        (p.respawnHours < 0 || p.respawnHours > 8760)) ||
      (p.spawnWindowHours !== undefined &&
        (p.spawnWindowHours < 0.01 || p.spawnWindowHours > 8760))
    )
      throw new BadRequestException('Invalid boss settings')
  }
  async findByGuild(guildId: string): Promise<CustomBoss[]> {
    return this.repo.find({ where: { guildId }, order: { bossName: 'ASC' } })
  }

  async findOne(guildId: string, bossName: string): Promise<CustomBoss | null> {
    return this.repo.findOne({ where: { guildId, bossName } })
  }

  async update(
    guildId: string,
    bossName: string,
    partial: Partial<
      Pick<CustomBoss, 'displayName' | 'respawnHours' | 'spawnWindowHours'>
    >,
  ): Promise<CustomBoss | null> {
    const existing = await this.findOne(guildId, bossName)
    if (!existing) return null

    this.validate(partial)
    Object.assign(existing, partial)
    return this.repo.save(existing)
  }

  async delete(guildId: string, bossName: string): Promise<boolean> {
    // Удаляем все связанные логи (с инвалидацией кэша)
    const result = await this.repo.delete({ guildId, bossName })
    const deleted = (result.affected ?? 0) > 0

    if (deleted) {
      await this.repo.query(
        'DELETE FROM boss_pack WHERE guild_id=$1 AND boss_name=$2',
        [guildId, bossName],
      )
      await this.repo.query(
        'DELETE FROM raid_plans WHERE guild_id=$1 AND boss_name=$2',
        [guildId, bossName],
      )
      this.logger.log(`Custom boss deleted: ${bossName} on guild ${guildId}`)
    }

    return deleted
  }

  /** Получить список имен для автокомплита (до 25 — лимит Discord) */
  async getNamesForAutocomplete(
    guildId: string,
    search?: string,
  ): Promise<string[]> {
    const all = await this.findByGuild(guildId)
    let names = all.map((b) => b.bossName)
    if (search) {
      const lower = search.toLowerCase()
      names = names.filter((n) => n.toLowerCase().includes(lower))
    }
    return names.slice(0, 25)
  }
}
