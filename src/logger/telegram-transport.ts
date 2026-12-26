// eslint-disable-next-line @typescript-eslint/no-require-imports
import TransportBase = require('winston-transport')
import { redactText } from './redact'

/**
 * Winston transport, который отправляет ERROR-логи в Telegram.
 * TelegramService подключается через setTelegramSend() после инициализации приложения.
 */
export class TelegramTransport extends TransportBase {
  private telegramSend: ((text: string) => Promise<void>) | null = null

  // Дедупликация: ключ = context+message, значение = timestamp последней отправки
  private readonly dedup = new Map<string, number>()
  private readonly DEDUP_TTL_MS = 5 * 60 * 1000 // 5 минут

  constructor() {
    super({ level: 'error' })
  }

  setTelegramSend(fn: (text: string) => Promise<void>): void {
    this.telegramSend = fn
  }

  log(info: any, callback: () => void): void {
    setImmediate(() => this.emit('logged', info))

    if (!this.telegramSend) {
      callback()
      return
    }

    const context = redactText(info.context || 'App', 120)
    const message = redactText(info.message || '', 700)
    const key = `${context}:${message}`.slice(0, 100)

    const lastSent = this.dedup.get(key)
    const now = Date.now()

    if (lastSent && now - lastSent < this.DEDUP_TTL_MS) {
      callback()
      return
    }

    this.cleanDedup()
    if (this.dedup.size >= 512) this.dedup.delete(this.dedup.keys().next().value!)
    this.dedup.set(key, now)

    const ru = process.env.SYSTEM_LANGUAGE === 'ru'
    const text =
      `🔴 <b>${ru ? 'Ошибка бота' : 'Bot Error'}</b>\n\n` +
      `📍 <b>${ru ? 'Контекст' : 'Context'}:</b> <code>${this.esc(context)}</code>\n` +
      `💬 <b>${ru ? 'Сообщение' : 'Message'}:</b> ${this.esc(message)}`

    this.telegramSend(text).catch(() => {})
    callback()
  }

  private cleanDedup(): void {
    const now = Date.now()
    for (const [key, ts] of this.dedup) {
      if (now - ts > this.DEDUP_TTL_MS) this.dedup.delete(key)
    }
  }

  private esc(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
}

export const telegramTransport = new TelegramTransport()
