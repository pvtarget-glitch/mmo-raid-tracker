import 'reflect-metadata'
import { version } from './common/version'
import 'dotenv/config'
import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { AppLogger } from './logger/app-logger'
import { telegramTransport } from './logger/telegram-transport'
import { TelegramService } from './telegram/telegram.service'
import { applyHttpSecurity } from './common/http-security'
import { publicOrigin, sessionSecret } from './api/auth/origin'

async function bootstrap() {
  for (const key of ['DISCORD_TOKEN','DISCORD_CLIENT_ID','DISCORD_CLIENT_SECRET','DISCORD_REDIRECT_URI','DB_PASSWORD','REDIS_PASSWORD'])
    if (!process.env[key]?.trim()) throw new Error('Missing ' + key)
  publicOrigin()
  sessionSecret()
  const app = await NestFactory.create(AppModule, { logger: AppLogger })
  app.enableShutdownHooks()
  applyHttpSecurity(app)
  try {
    const telegramService = app.get(TelegramService)
    if (telegramService?.isConfigured) telegramTransport.setTelegramSend(text => telegramService.send(text))
  } catch { console.warn('Telegram transport unavailable') }
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  const port = process.env.API_PORT || 3000
  await app.listen(port)
  console.log(`MMO Raid Tracker v${version} · HTTP port ${port}`)
}
bootstrap().catch(() => { console.error('MMO Raid Tracker failed to initialize; check the configured services and required environment variables'); process.exit(1) })
