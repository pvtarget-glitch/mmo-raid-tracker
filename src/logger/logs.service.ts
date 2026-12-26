import { serviceLines } from './service-lines'
import { redactText } from './redact'
import { Injectable } from '@nestjs/common'
import * as fs from 'fs'
import * as path from 'path'
import * as readline from 'readline'

export interface LogEntry {
  timestamp: string
  level: string
  context: string
  message: string
  stack?: string
}

export type LogSource = 'bot' | 'postgres' | 'redis'
export type LogLevel = 'all' | 'error' | 'warn' | 'log' | 'verbose' | 'debug'

@Injectable()
export class LogsService {
  private readonly logDir = process.env.LOG_DIR || 'logs'

  async getLogs(options: {
    source: LogSource
    level: LogLevel
    limit: number
    offset: number
    search?: string
  }): Promise<{ entries: LogEntry[]; total: number }> {
    const { source, level, limit, offset, search } = options

    if (source === 'bot') {
      return this.getBotLogs(level, limit, offset, search)
    }

    return this.getServiceLogs(source, level, limit, offset, search)
  }

  /**
   * Читает JSON-логи NestJS (Winston) из файла
   */
  private async getBotLogs(
    level: LogLevel,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<{ entries: LogEntry[]; total: number }> {
    const today = new Date().toISOString().slice(0, 10)
    const filePath = path.join(this.logDir, `app-${today}.log`)

    if (!fs.existsSync(filePath) || !fs.lstatSync(filePath).isFile()) {
      return { entries: [], total: 0 }
    }

    const lines = await this.readLines(filePath)
    const entries: LogEntry[] = []

    for (const line of lines) {
      if (!line.trim()) continue
      try {
        const parsed = JSON.parse(line)
        const entry: LogEntry = {
          timestamp: parsed.timestamp || new Date().toISOString(),
          level: this.normalizeLevel(parsed.level),
          context: redactText(parsed.context || parsed.label || 'App', 120),
          message: redactText(parsed.message || ''),
          stack: parsed.stack ? redactText(parsed.stack) : undefined,
        }

        if (level !== 'all' && entry.level !== level) continue
        if (
          search &&
          !entry.message.toLowerCase().includes(search.toLowerCase()) &&
          !entry.context.toLowerCase().includes(search.toLowerCase())
        )
          continue

        entries.push(entry)
      } catch {
        // пропускаем невалидные строки
      }
    }

    entries.reverse()
    const total = entries.length
    return { entries: entries.slice(offset, offset + limit), total }
  }

  /**
   * Читает логи PostgreSQL или Redis из файлов
   */
  private async getServiceLogs(
    source: 'postgres' | 'redis',
    level: LogLevel,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<{ entries: LogEntry[]; total: number }> {
    const lines = await serviceLines(source)
    const entries: LogEntry[] = []

    for (const line of lines) {
      if (!line.trim()) continue

      const entry =
        source === 'postgres'
          ? this.parsePgLine(line)
          : this.parseRedisLine(line)

      if (!entry) continue
      if (level !== 'all' && entry.level !== level) continue
      if (search && !entry.message.toLowerCase().includes(search.toLowerCase()))
        continue

      entries.push(entry)
    }

    entries.reverse()
    const total = entries.length
    return { entries: entries.slice(offset, offset + limit), total }
  }

  private parsePgLine(line: string): LogEntry | null {
    // Формат: 2026-02-24 06:04:33.046 UTC [918705] FATAL:  ...
    const match = line.match(
      /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d+) UTC \[\d+\] (LOG|FATAL|ERROR|WARNING|INFO|DEBUG|DETAIL|NOTICE):\s+(.+)$/,
    )
    if (!match) return null
    return {
      timestamp: new Date(match[1] + ' UTC').toISOString(),
      level: this.normalizePgLevel(match[2]),
      context: 'PostgreSQL',
      message: match[3],
    }
  }

  private parseRedisLine(line: string): LogEntry | null {
    // Формат: 1:M 18 Feb 2026 16:49:12.113 * Background saving...
    const match = line.match(
      /^\d+:[A-Z]\s+(\d{2} \w{3} \d{4} \d{2}:\d{2}:\d{2}\.\d+)\s+([*#\-!])\s+(.+)$/,
    )
    if (!match) return null
    return {
      timestamp: new Date(match[1]).toISOString(),
      level: this.normalizeRedisLevel(match[2]),
      context: 'Redis',
      message: match[3],
    }
  }

  private async readLines(filePath: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const lines: string[] = []
      const rl = readline.createInterface({
        input: fs.createReadStream(filePath, { encoding: 'utf8', start: Math.max(0, fs.statSync(filePath).size - 1024 * 1024) }),
        crlfDelay: Infinity,
      })
      rl.on('line', (line) => lines.push(line))
      rl.on('close', () => resolve(lines))
      rl.on('error', reject)
    })
  }

  private normalizeLevel(level: string): string {
    const map: Record<string, string> = {
      error: 'error',
      warn: 'warn',
      warning: 'warn',
      info: 'log',
      log: 'log',
      verbose: 'verbose',
      debug: 'debug',
    }
    return map[level?.toLowerCase()] || 'log'
  }

  private normalizePgLevel(level: string): string {
    const map: Record<string, string> = {
      FATAL: 'error',
      ERROR: 'error',
      WARNING: 'warn',
      LOG: 'log',
      INFO: 'log',
      NOTICE: 'log',
      DEBUG: 'debug',
      DETAIL: 'verbose',
    }
    return map[level] || 'log'
  }

  private normalizeRedisLevel(symbol: string): string {
    const map: Record<string, string> = {
      '#': 'warn',
      '!': 'error',
      '-': 'verbose',
      '*': 'log',
    }
    return map[symbol] || 'log'
  }
}
