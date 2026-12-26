import { GuildConfig } from '../guild/entities/guild-config.entity'
import { KillLog } from '../kill-log/entities/kill-log.entity'
import { presets, BossCatalog } from '../common/game-presets'
import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { BossSettings } from './entities/boss-settings.entity'

import { RedisCacheService } from '../cache/redis-cache.service'
import { CustomBossService } from '../custom-boss/custom-boss.service'

@Injectable()
export class BossService {
  private readonly logger = new Logger(BossService.name)

  constructor(
    @InjectRepository(BossSettings)
    private readonly repo: Repository<BossSettings>,
    private readonly cache: RedisCacheService,
    private readonly customBossService: CustomBossService,
  ) {}

  async defaults(guildId: string): Promise<BossCatalog> {
    const cfg = await this.repo.manager.findOneBy(GuildConfig, { guildId })
    return presets[cfg?.gamePreset ?? 'lineage2'] ?? {}
  }
  async getGuildBossPool(guildId: string, includeDisabled = false) {
    const metadata: {
      boss_name: string
      category: string
      disabled: boolean
      x: number | null
      y: number | null
    }[] = await this.repo.query('SELECT * FROM boss_pack WHERE guild_id=$1', [
      guildId,
    ])
    const plans: { boss_name: string; plan: import('../common/plan').Plan }[] =
      await this.repo.query('SELECT * FROM raid_plans WHERE guild_id=$1', [
        guildId,
      ])
    const [defaults, settings, custom, logs] = await Promise.all([
      this.defaults(guildId),
      this.getAllForGuild(guildId),
      this.customBossService.findByGuild(guildId),
      this.repo.manager
        .createQueryBuilder(KillLog, 'k')
        .distinctOn(['k.bossName'])
        .where(
          'k.guildId=:guildId AND k.closedAt IS NULL AND k.window_end > now()',
          { guildId },
        )
        .orderBy('k.bossName')
        .addOrderBy('k.id', 'DESC')
        .getMany(),
    ])
    const built = Object.entries(defaults).map(([bossName, v]) => ({
      bossName,
      imageUrl: null,
      imageDisplayMode: 'thumbnail' as const,
      location: null,
      notes: null,
      embedColor: '#9b59b6',
      mentionRoleId: null,
      ...v,
      ...settings.find((s) => s.bossName === bossName),
      custom: false,
    }))
    return [
      ...built,
      ...custom
        .filter((c) => !Object.hasOwnProperty.call(defaults, c.bossName))
        .map((c) => ({ ...c, type: 'custom' as const, custom: true })),
    ]
      .map((b) => ({
        ...b,
        ...metadata.find((m) => m.boss_name === b.bossName),
        plan: plans.find((p) => p.boss_name === b.bossName)?.plan,
        log: logs.find((l) => l.bossName === b.bossName),
      }))
      .filter((b) => includeDisabled || !b.disabled)
  }
  /** Получить настройки босса (или null → использовать дефолт) */
  async getSettings(
    guildId: string,
    bossName: string,
  ): Promise<BossSettings | null> {
    return this.repo.findOne({ where: { guildId, bossName } })
  }

  /** Все кастомные настройки для гильдии */
  async getAllForGuild(guildId: string): Promise<BossSettings[]> {
    return this.repo.find({ where: { guildId } })
  }

  /** Upsert настроек + инвалидация кэша */
  async upsert(
    guildId: string,
    bossName: string,
    respawnHours: number,
    spawnWindowHours: number,
    extra: import('../common/profile').Profile &
      Partial<
        Pick<BossSettings, 'mentionRoleId' | 'dropLabel' | 'trackDrop'>
      > = {},
  ): Promise<BossSettings> {
    await this.repo.upsert(
      { guildId, bossName, respawnHours, spawnWindowHours, ...extra },
      ['guildId', 'bossName'],
    )
    const saved = await this.repo.findOneByOrFail({ guildId, bossName })
    await this.cache.invalidateBossSettings(guildId, bossName)
    return saved
  }

  /** Удалить настройки + инвалидация кэша */
  async delete(guildId: string, bossName: string): Promise<boolean> {
    const result = await this.repo.delete({ guildId, bossName })
    await this.cache.invalidateBossSettings(guildId, bossName)
    return (result.affected ?? 0) > 0
  }
}
