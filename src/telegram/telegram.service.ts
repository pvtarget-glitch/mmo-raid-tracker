import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SetupConfigService } from '../setup/setup-config.service'

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name)
  constructor(private readonly cfg: ConfigService, private readonly setup: SetupConfigService) {}
  private get botToken() { return this.setup.telegramToken }
  private get chatId() { return this.setup.telegramChatId }

  async healthy() {
    if (!this.botToken) return null
    try {
      return (
        await fetch('https://api.telegram.org/bot' + this.botToken + '/getMe', {
          redirect: 'error', signal: AbortSignal.timeout(4000),
        })
      ).ok
    } catch {
      return false
    }
  }
  private text(en: string, ru: string) {
    return this.cfg.get('SYSTEM_LANGUAGE') === 'ru' ? ru : en
  }
  get isConfigured(): boolean {
    return !!(this.botToken && this.chatId)
  }

  async clan(
    cfg: { telegramChatId: string | null; telegramThreadId: number | null },
    text: string,
  ) {
    if (!cfg.telegramChatId || !this.botToken) return false
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${this.botToken}/sendMessage`,
        {
          method: 'POST',
          redirect: 'error', signal: AbortSignal.timeout(6000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: cfg.telegramChatId,
            message_thread_id: cfg.telegramThreadId ?? undefined,
            text,
          }),
        },
      )
      return res.ok
    } catch {
      return false
    }
  }
  async send(text: string): Promise<void> {
    if (!this.isConfigured) return

    const maxAttempts = 3
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`
        const res = await fetch(url, {
          method: 'POST',
          redirect: 'error', signal: AbortSignal.timeout(6000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: this.chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        })
        if (!res.ok) {
          this.logger.warn(`Telegram API error: ${res.status}`)
        }
        return
      } catch (error) {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 2000 * attempt)) // 2s, 4s
        } else {
          this.logger.warn('Telegram delivery failed')
        }
      }
    }
  }

  /** Уведомление о добавлении бота на сервер */
  async notifyGuildAdded(params: {
    guildName: string
    guildId: string
    memberCount: number
    ownerTag: string
    ownerId: string
  }): Promise<void> {
    const msg =
      `🟢 <b>${this.text('Bot added to server', 'Бот добавлен на сервер')}</b>\n\n` +
      `📛 <b>${this.text('Server:', 'Сервер:')}</b> ${this.esc(params.guildName)}\n` +
      `🆔 <b>ID:</b> <code>${params.guildId}</code>\n` +
      `👥 <b>${this.text('Members:', 'Участники:')}</b> ${params.memberCount}\n` +
      `👑 <b>${this.text('Owner:', 'Владелец:')}</b> ${this.esc(params.ownerTag)}\n` +
      `🆔 <b>${this.text('Owner ID:', 'ID владельца:')}</b> <code>${params.ownerId}</code>`

    await this.send(msg)
  }

  /** Уведомление об ошибках бота в логах */
  async notifyBruteForce(params: {
    attempts: number
    period: string
  }): Promise<void> {
    const msg =
      `⚠️ <b>${this.text('Brute-force detected on PostgreSQL', 'Ошибки авторизации PostgreSQL')}</b>\n\n` +
      `📊 <b>${this.text('Failed attempts:', 'Неудачные попытки:')}</b> ${params.attempts}\n` +
      `⏱ <b>${this.text('Period:', 'Период:')}</b> ${this.text(params.period, 'последние 60 секунд')}`

    await this.send(msg)
  }

  /** Уведомление об удалении бота с сервера */
  async notifyGuildRemoved(params: {
    guildName: string
    guildId: string
  }): Promise<void> {
    const msg =
      `🔴 <b>${this.text('Bot removed from server', 'Бот удалён с сервера')}</b>\n\n` +
      `📛 <b>${this.text('Server:', 'Сервер:')}</b> ${this.esc(params.guildName)}\n` +
      `🆔 <b>ID:</b> <code>${params.guildId}</code>`

    await this.send(msg)
  }

  private esc(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
}
