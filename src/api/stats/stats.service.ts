import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Not, Repository } from 'typeorm'
import { GuildConfig } from '../../guild/entities/guild-config.entity'
import { KillLog } from '../../kill-log/entities/kill-log.entity'
import { CustomBoss } from '../../custom-boss/entities/custom-boss.entity'
import { RedisCacheService } from '../../cache/redis-cache.service'

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(GuildConfig)
    private readonly guildRepo: Repository<GuildConfig>,
    @InjectRepository(KillLog)
    private readonly killLogRepo: Repository<KillLog>,
    @InjectRepository(CustomBoss)
    private readonly customBossRepo: Repository<CustomBoss>,
    private readonly cacheService: RedisCacheService,
  ) {}

  /**
   * Get overview statistics (cached for 5 minutes)
   */
  async getOverview() {
    const cacheKey = 'stats:overview:utc:v2'
    const cached = await this.cacheService.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const todayStart = new Date()
    todayStart.setUTCHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setUTCHours(23, 59, 59, 999)

    const [
      totalGuilds,
      totalKills,
      totalCustomBosses,
      killsToday,
      killsThisWeek,
      activeGuilds,
      uniqueBosses,
    ] = await Promise.all([
      this.guildRepo.count(),
      this.killLogRepo.countBy({ whoKilled: Not('Scheduled') }),
      this.customBossRepo.count(),
      this.killLogRepo
        .createQueryBuilder('log')
        .where("log.whoKilled <> 'Scheduled'")
        .andWhere('log.todUtc >= :todayStart', { todayStart })
        .andWhere('log.todUtc <= :todayEnd', { todayEnd })
        .getCount(),
      this.killLogRepo
        .createQueryBuilder('log')
        .where("log.whoKilled <> 'Scheduled'")
        .andWhere('log.todUtc >= :sevenDaysAgo', { sevenDaysAgo })
        .getCount(),
      this.killLogRepo
        .createQueryBuilder('log')
        .select('COUNT(DISTINCT log.guildId)', 'count')
        .innerJoin(GuildConfig, 'guild', 'guild.guildId = log.guildId')
        .where("log.whoKilled <> 'Scheduled'")
        .andWhere('log.todUtc >= :sevenDaysAgo', { sevenDaysAgo })
        .getRawOne()
        .then((r) => parseInt(r.count || '0')),
      this.killLogRepo
        .createQueryBuilder('log')
        .where("log.whoKilled <> 'Scheduled'")
        .select('COUNT(DISTINCT log.bossName)', 'count')
        .getRawOne()
        .then((r) => parseInt(r.count || '0')),
    ])

    const result = {
      totalGuilds,
      activeGuilds,
      totalKills,
      totalCustomBosses,
      bossesTracked: uniqueBosses,
      killsToday,
      killsThisWeek,
    }

    await this.cacheService.set(cacheKey, JSON.stringify(result), 300) // 5 minutes
    return result
  }

  /**
   * Get chart data for kills over time
   */
  async getChartData(period: '7d' | '30d' | '90d' = '7d') {
    const cacheKey = `stats:chart:utc:${period}`
    const cached = await this.cacheService.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
    const end = new Date()
    end.setUTCHours(0, 0, 0, 0)
    const start = new Date(+end - (days - 1) * 86400000)
    const rows: { day: string; kills: number; bosses: number }[] =
      await this.killLogRepo.query(
        `SELECT to_char(tod_utc AT TIME ZONE 'UTC','YYYY-MM-DD') AS day,count(*)::int AS kills,count(DISTINCT boss_name)::int AS bosses FROM kill_logs WHERE undone_at IS NULL AND who_killed IN ('Ally','Enemy') AND tod_utc >= $1 AND tod_utc < $2 GROUP BY 1`,
        [start, new Date(+end + 86400000)],
      )
    const byDay = new Map(rows.map((r) => [r.day, r]))
    const dates = Array.from({ length: days }, (_, i) =>
      new Date(+start + i * 86400000).toISOString().slice(0, 10),
    )
    const killsByDay = dates.map((day) => byDay.get(day)?.kills ?? 0)
    const activeBosses = dates.map((day) => byDay.get(day)?.bosses ?? 0)
    const result = { labels: dates, killsByDay, activeBosses }
    await this.cacheService.set(cacheKey, JSON.stringify(result), 300) // 5 minutes
    return result
  }
}
