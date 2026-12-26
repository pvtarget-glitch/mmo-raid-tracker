import { serviceLines } from './service-lines'
import { Injectable, Logger } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { TelegramService } from '../telegram/telegram.service'

@Injectable()
export class BruteForceMonitorService {
  private readonly logger = new Logger(BruteForceMonitorService.name)
  private lastAlertAt = 0
  private readonly ALERT_COOLDOWN_MS = 10 * 60 * 1000 // 10 минут между алертами

  constructor(private readonly telegram: TelegramService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async checkBruteForce(): Promise<void> {
    if (!this.telegram.isConfigured) return

    const stdout = (await serviceLines('postgres'))
      .filter(
        (line) => Date.parse(line.slice(0, 23) + ' UTC') >= Date.now() - 60000,
      )
      .join('\n')
    const failedAttempts = stdout
      .split('\n')
      .filter(
        (line) =>
          line.includes('FATAL') &&
          line.includes('password authentication failed'),
      )

    if (failedAttempts.length === 0) return

    const now = Date.now()
    if (now - this.lastAlertAt < this.ALERT_COOLDOWN_MS) return

    this.lastAlertAt = now
    this.logger.warn(
      `Brute-force detected: ${failedAttempts.length} failed auth attempts in last 60s`,
    )

    await this.telegram.notifyBruteForce({
      attempts: failedAttempts.length,
      period: 'last 60 seconds',
    })
  }
}
