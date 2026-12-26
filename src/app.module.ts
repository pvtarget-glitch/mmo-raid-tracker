import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { ScheduleModule } from '@nestjs/schedule'
import { ServeStaticModule } from '@nestjs/serve-static'
import { TypeOrmModule } from '@nestjs/typeorm'
import { IntentsBitField } from 'discord.js'
import { DeferredNecordModule } from './setup/deferred-necord.module'
import { SetupModule } from './setup/setup.module'
import { secretFile } from './setup/state'
import { join } from 'path'

import { ApiModule } from './api/api.module'
import { CommandsModule } from './api/commands/commands.module'
import { StatsModule } from './api/stats/stats.module'
import { BossModule } from './boss/boss.module'
import { CacheModule } from './cache/cache.module'
import { SessionModule } from './api/auth/session.module'
import { CustomBossModule } from './custom-boss/custom-boss.module'
import { DiscordBotModule } from './discord/discord.module'
import { GuildModule } from './guild/guild.module'
import { I18nModule } from './i18n/i18n.module'
import { KillLogModule } from './kill-log/kill-log.module'
import { LogsModule } from './logger/logs.module'
import { SettingsLogModule } from './settings-log/settings-log.module'
import { SpawnNotifierModule } from './spawn-notifier/spawn-notifier.module'
import { TelegramModule } from './telegram/telegram.module'

@Module({
  imports: [
    // ─── Config ────────────────────────────────────────
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),

    // ─── Scheduler ─────────────────────────────────────
    ScheduleModule.forRoot(),

    // ─── Redis Cache (global) ──────────────────────────
    CacheModule,
    SessionModule,
    SetupModule,

    // ─── i18n (global) ─────────────────────────────────
    I18nModule,

    // ─── Telegram (global) ─────────────────────────────
    TelegramModule,

    // ─── Static files (Vue SPA) ────────────────────────
    ServeStaticModule.forRoot(
      {
        rootPath: join(process.cwd(), 'uploads', 'bosses'),
        serveRoot: '/uploads/bosses',
        serveStaticOptions: {
          index: false,
          fallthrough: false,
          setHeaders: (res) =>
            res.setHeader('X-Content-Type-Options', 'nosniff'),
        },
      },
      {
        rootPath: join(__dirname, 'images'),
        serveRoot: '/images',
        serveStaticOptions: { index: false, fallthrough: false },
      },
      {
        rootPath: join(__dirname, '..', 'web-dist'),
        exclude: ['/api/{*splat}', '/uploads/{*splat}', '/images/{*splat}'],
      },
    ),

    // ─── REST API ──────────────────────────────────────
    ApiModule,

    // ─── Database ──────────────────────────────────────
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        host: cfg.get('DB_HOST', 'localhost'),
        port: cfg.get<number>('DB_PORT', 5432),
        username: cfg.get('DB_USERNAME', 'postgres'),
        password: secretFile('db'),
        database: cfg.get('DB_NAME', 'scp_raid_tracker'),
        entities: [join(__dirname, '**/*.entity.js')],
        migrations: [join(__dirname, 'database/migrations/*.js')],
        // Views and queue tables are defined by migrations, including in development.
        migrationsRun: true,
        synchronize: false,
      }),
    }),

    // ─── Necord (Discord) ──────────────────────────────
    DeferredNecordModule.forRoot({
        token: '',
        retryLimit: 5,
        intents: [
          IntentsBitField.Flags.Guilds,
          IntentsBitField.Flags.GuildMembers,
          IntentsBitField.Flags.GuildMessages,
          IntentsBitField.Flags.MessageContent,
          IntentsBitField.Flags.GuildScheduledEvents,
        ],
    }),

    // ─── Feature modules ───────────────────────────────
    BossModule,
    GuildModule,
    KillLogModule,
    CustomBossModule,
    SettingsLogModule,
    SpawnNotifierModule,
    DiscordBotModule,
    StatsModule,
    CommandsModule,
    LogsModule,
  ],
})
export class AppModule {}
