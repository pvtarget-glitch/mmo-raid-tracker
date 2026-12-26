// src/kill-log/kill-log.service.ts
import { raidWindow } from '../common/plan'
import { ConflictException, Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Not, IsNull, MoreThan, Repository } from 'typeorm'
import { RedisCacheService } from '../cache/redis-cache.service'
import { KillLog } from './entities/kill-log.entity'

export interface CreateKillLogDto {
  guildId: string
  guildName: string
  bossName: string
  whoKilled: string
  dropResult: string
  respawnHours: number
  todUtc: Date
  windowStart: Date
  windowEnd: Date
  offsetMinutes: number
  reportedById: string
  reportedByTag: string
}

@Injectable()
export class KillLogService {
  private readonly logger = new Logger(KillLogService.name)

  constructor(
    @InjectRepository(KillLog)
    private readonly repo: Repository<KillLog>,
    private readonly cache: RedisCacheService,
  ) {}

  async allowed(i: import('discord.js').BaseInteraction, min: number) {
    if (i.memberPermissions?.has('Administrator')) return true
    const rows: { role_id: string; level: number }[] = await this.repo.query(
      'SELECT * FROM raid_roles WHERE guild_id=$1',
      [i.guild?.id],
    )
    if (!rows.length) return min <= 2
    const roles = i.member?.roles
    return rows.some(
      (r) =>
        r.level >= min &&
        (Array.isArray(roles)
          ? roles.includes(r.role_id)
          : roles?.cache.has(r.role_id)),
    )
  }
  async correct(
    guildId: string,
    b: {
      bossName: string
      respawnHours: number
      spawnWindowHours: number
      plan?: import('../common/plan').Plan
    },
    id: number,
    actor: string,
    time?: Date,
  ) {
    const { bossName } = b
    return this.repo.manager.transaction(async (em) => {
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        guildId + ':' + bossName,
      ])
      const repo = em.getRepository(KillLog)
      const [log, previous] = await repo.find({
        where: { guildId, bossName, whoKilled: Not('Scheduled') },
        order: { id: 'DESC' },
        take: 2,
      })
      if (
        !log ||
        log.id !== id ||
        (time &&
          (!Number.isFinite(+time) ||
            +time > Date.now() ||
            +time < Date.now() - 604800000 ||
            (previous && time <= previous.todUtc)))
      )
        throw new ConflictException('Check latest report and time')
      await em.query(
        'INSERT INTO raid_changes(guild_id,actor,log_id,old_time,new_time) VALUES($1,$2,$3,$4,$5)',
        [guildId, actor, id, log.todUtc, time ?? null],
      )
      await em.query(
        'UPDATE kill_logs SET closed_at=now() WHERE guild_id=$1 AND boss_name=$2 AND closed_at IS NULL',
        [guildId, bossName],
      )
      await em.query('DELETE FROM telegram_queue WHERE log_id=$1', [id])
      if (time) {
        await repo.update(id, {
          todUtc: time,
          ...raidWindow(b, time),
          offsetMinutes: Math.floor((Date.now() - +time) / 60000),
          closedAt: null,
          noticeStage: 99,
        })
      } else {
        await repo.softDelete(id)
        if (previous && +previous.windowEnd > Date.now())
          await repo.update(previous.id, { closedAt: null })
      }
      return { id }
    })
  }
  async create(dto: CreateKillLogDto, expectedId?: number): Promise<KillLog> {
    return this.repo.manager.transaction(async (em) => {
      const { guildId, bossName } = dto
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        guildId + ':' + bossName,
      ])
      const repo = em.getRepository(KillLog)
      const active = await repo.findOne({
        where: {
          guildId,
          bossName,
          closedAt: IsNull(),
          windowEnd: MoreThan(new Date()),
        },
        order: { id: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      })
      if (dto.whoKilled === 'Scheduled') {
        if (active) return active
      } else if (expectedId === undefined) {
        const last = await repo.findOne({
          where: { guildId, bossName, whoKilled: Not('Scheduled') },
          order: { id: 'DESC' },
        })
        if (last && +dto.todUtc <= +last.todUtc + 60000)
          throw new ConflictException('Duplicate or earlier TOD')
      }
      if (
        expectedId !== undefined &&
        (active?.id !== expectedId ||
          active.windowStart.getTime() > Date.now() + 900000)
      )
        throw new Error('Expired raid')
      await repo.update(
        {
          guildId,
          bossName,
          closedAt: IsNull(),
          windowEnd: MoreThan(new Date()),
        },
        { closedAt: new Date() },
      )
      return repo.save(repo.create(dto))
    })
  }
  private async invalidateNotifications(logId: number): Promise<void> {
    const thresholds = [60, 15, 0, -5]

    // Удаляем флаги уведомлений
    for (const t of thresholds) {
      await this.cache.del(`notif:${logId}:${t}`)
      await this.cache.del(`lock:notif:${logId}:${t}`)
    }

    // Удаляем ссылку на сообщение
    await this.cache.del(`spawn-msg:${logId}`)
  }

  /** Последние N записей для гильдии */
  async getRecentByGuild(guildId: string, limit = 20): Promise<KillLog[]> {
    return this.repo.find({
      where: { guildId, whoKilled: Not('Scheduled') },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }

  /** Последние записи конкретного босса */
  async getRecentByBoss(
    guildId: string,
    bossName: string,
    limit = 10,
  ): Promise<KillLog[]> {
    return this.repo.find({
      where: { guildId, bossName, whoKilled: Not('Scheduled') },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }

  /** Удалить все логи для босса (при удалении кастомного босса) */
  async deleteByBoss(guildId: string, bossName: string): Promise<number> {
    // Сначала инвалидируем кэш
    const logs = await this.repo.find({
      where: { guildId, bossName },
    })

    for (const log of logs) {
      await this.invalidateNotifications(log.id)
    }

    const result = await this.repo.delete({ guildId, bossName })
    return result.affected ?? 0
  }
}
