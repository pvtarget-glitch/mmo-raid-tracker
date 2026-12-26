import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'
import { secretFile } from '../setup/state'

@Injectable()
export class RedisCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name)
  private readonly redis: Redis
  private readonly DEFAULT_TTL = 300 // 5 минут

  constructor(private readonly config: ConfigService) {
    this.redis = new Redis({
      host: this.config.get('REDIS_HOST', 'localhost'),
      port: this.config.get<number>('REDIS_PORT', 6379),
      password: secretFile('redis'),
      db: this.config.get<number>('REDIS_DB', 0),
      retryStrategy: (times) => Math.min(times * 200, 3000),
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 5000,
      commandTimeout: 4000,
    })

    this.redis
      .connect()
      .then(() => {
        this.logger.log('✅ Redis connected')
      })
      .catch((err) => {
        this.logger.warn(
          '⚠️ Redis connection failed, cache disabled',
        )
      })

    this.redis.on('error', (err) => {
      this.logger.warn('Redis connection error')
    })
  }

  async healthy() {
    return (
      this.connected && (await this.redis.ping().catch(() => null)) === 'PONG'
    )
  }
  private get connected(): boolean {
    return this.redis.status === 'ready'
  }

  // ─── Boss settings cache ──────────────────────────────

  private bossSettingsKey(guildId: string, bossName: string): string {
    return `boss:settings:${guildId}:${bossName}`
  }

  private allBossSettingsKey(guildId: string): string {
    return `boss:settings:all:${guildId}`
  }

  async setNX(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    if (!this.connected) return true
    try {
      const result = await this.redis.set(key, value, 'EX', ttlSeconds, 'NX')
      return result === 'OK'
    } catch {
      return true
    }
  }

  async getBossSettings(
    guildId: string,
    bossName: string,
  ): Promise<{ respawnHours: number; spawnWindowHours: number } | null> {
    if (!this.connected) return null
    try {
      const data = await this.redis.get(this.bossSettingsKey(guildId, bossName))
      return data ? JSON.parse(data) : null
    } catch {
      return null
    }
  }

  async setBossSettings(
    guildId: string,
    bossName: string,
    settings: { respawnHours: number; spawnWindowHours: number },
    ttl = this.DEFAULT_TTL,
  ): Promise<void> {
    if (!this.connected) return
    try {
      await this.redis.set(
        this.bossSettingsKey(guildId, bossName),
        JSON.stringify(settings),
        'EX',
        ttl,
      )
    } catch {}
  }

  /** Инвалидировать кэш настроек босса + кэш allSettings */
  async invalidateBossSettings(
    guildId: string,
    bossName: string,
  ): Promise<void> {
    if (!this.connected) return
    try {
      await this.redis.del(this.bossSettingsKey(guildId, bossName))
      await this.redis.del(this.allBossSettingsKey(guildId))
    } catch {}
  }

  /** Инвалидировать весь кэш гильдии (при добавлении/удалении кастомных боссов) */
  async invalidateGuild(guildId: string): Promise<void> {
    if (!this.connected) return
    try {
      const pattern = `boss:settings:*${guildId}*`
      const customPattern = `custom:bosses:${guildId}`
      for await (const keys of this.redis.scanStream({
        match: pattern,
        count: 100,
      })) {
        if (keys.length)
          await this.redis
            .pipeline()
            .del(...keys)
            .exec()
      }
      await this.redis.del(customPattern)
    } catch {}
  }

  // ─── Custom bosses cache ──────────────────────────────

  private customBossesKey(guildId: string): string {
    return `custom:bosses:${guildId}`
  }

  async getCustomBosses(guildId: string): Promise<any[] | null> {
    if (!this.connected) return null
    try {
      const data = await this.redis.get(this.customBossesKey(guildId))
      return data ? JSON.parse(data) : null
    } catch {
      return null
    }
  }

  async setCustomBosses(
    guildId: string,
    bosses: any[],
    ttl = this.DEFAULT_TTL,
  ): Promise<void> {
    if (!this.connected) return
    try {
      await this.redis.set(
        this.customBossesKey(guildId),
        JSON.stringify(bosses),
        'EX',
        ttl,
      )
    } catch {}
  }

  // ─── Generic ──────────────────────────────────────────

  async get(key: string): Promise<string | null> {
    if (!this.connected) return null
    try {
      return await this.redis.get(key)
    } catch {
      return null
    }
  }

  async set(key: string, value: string, ttl = this.DEFAULT_TTL): Promise<void> {
    if (!this.connected) return
    try {
      await this.redis.set(key, value, 'EX', ttl)
    } catch {}
  }

  async del(key: string): Promise<void> {
    if (!this.connected) return
    try {
      await this.redis.del(key)
    } catch {}
  }

  // Authentication is not a cache: on a Redis failure, every session operation fails closed.
  async setAuthSession(key: string, value: string, ttl: number) {
    if (!this.connected) throw new ServiceUnavailableException('Session store unavailable')
    try {
      if (await this.redis.set(key, value, 'EX', ttl, 'NX') !== 'OK')
        throw new Error()
    } catch { throw new ServiceUnavailableException('Session store unavailable') }
  }
  async getAuthSession(key: string) {
    if (!this.connected) throw new ServiceUnavailableException('Session store unavailable')
    try { return await this.redis.get(key) }
    catch { throw new ServiceUnavailableException('Session store unavailable') }
  }
  // Compare-and-set without extending lifetime or recreating a revoked/expired session.
  async updateAuthSession(key: string, previous: string, next: string) {
    if (!this.connected) throw new ServiceUnavailableException('Session store unavailable')
    try {
      return (await this.redis.eval("if redis.call('GET',KEYS[1]) == ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'XX','KEEPTTL'); return 1 else return 0 end", 1, key, previous, next)) === 1
    } catch { throw new ServiceUnavailableException('Session store unavailable') }
  }
  async deleteAuthSession(key: string) {
    if (!this.connected) throw new ServiceUnavailableException('Session store unavailable')
    try { await this.redis.del(key) }
    catch { throw new ServiceUnavailableException('Session store unavailable') }
  }

  onModuleDestroy() {
    this.redis.disconnect()
  }
}
