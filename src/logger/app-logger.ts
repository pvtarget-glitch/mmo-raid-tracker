import { LoggerService, LogLevel } from '@nestjs/common'
import * as winston from 'winston'
import 'winston-daily-rotate-file'
import { telegramTransport } from './telegram-transport'
import { redactText, redactValue } from './redact'

const logDir = process.env.LOG_DIR || 'logs'
const jsonFormat = winston.format.combine(winston.format.timestamp(), winston.format.json())
const output = winston.createLogger({
  level: 'debug',
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(info => `${info.timestamp || ''} ${String(info.level).toUpperCase()} [${String(info.context || 'App')}] ${String(info.message)}`),
      ),
    }),
    new winston.transports.DailyRotateFile({
      dirname: logDir, filename: 'app-%DATE%.log', datePattern: 'YYYY-MM-DD',
      maxFiles: '14d', maxSize: '20m', format: jsonFormat, level: 'debug',
    }),
    new winston.transports.DailyRotateFile({
      dirname: logDir, filename: 'error-%DATE%.log', datePattern: 'YYYY-MM-DD',
      maxFiles: '30d', maxSize: '10m', format: jsonFormat, level: 'error',
    }),
    telegramTransport,
  ],
})

class SafeAppLogger implements LoggerService {
  private levels: LogLevel[] = ['log','error','warn','debug','verbose','fatal']
  private write(level: LogLevel, message: unknown, args: unknown[]) {
    if (!this.levels.includes(level)) return
    const context = args.length && typeof args[args.length - 1] === 'string' ? redactText(args[args.length - 1], 120) : 'App'
    const stack = message instanceof Error ? redactText(message.stack) :
      level === 'error' && typeof args[0] === 'string' && /\bat\s|Error:/.test(args[0]) ? redactText(args[0]) : undefined
    const value = typeof message === 'string' ? redactText(message) :
      message instanceof Error ? redactText(message.message) : redactText(JSON.stringify(redactValue(message)) || '')
    output.log({ level: level === 'log' ? 'info' : level === 'fatal' ? 'error' : level, message: value, context, ...(stack ? { stack } : {}) })
  }
  log(message: unknown, ...args: unknown[]) { this.write('log',message,args) }
  warn(message: unknown, ...args: unknown[]) { this.write('warn',message,args) }
  error(message: unknown, ...args: unknown[]) { this.write('error',message,args) }
  debug(message: unknown, ...args: unknown[]) { this.write('debug',message,args) }
  verbose(message: unknown, ...args: unknown[]) { this.write('verbose',message,args) }
  fatal(message: unknown, ...args: unknown[]) { this.write('fatal',message,args) }
  setLogLevels(levels: LogLevel[]) { this.levels = [...levels] }
}
export const AppLogger = new SafeAppLogger()
