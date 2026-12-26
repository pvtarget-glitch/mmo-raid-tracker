import { OperationsController } from './controllers/operations.controller'
import { BoardController } from './controllers/board.controller'
import { MaintenanceController } from './controllers/maintenance.controller'
import { ReadinessController } from './controllers/readiness.controller'
import { RaidController } from './controllers/raid.controller'
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { AuthController } from './controllers/auth.controller'
import { GuildsController } from './controllers/guilds.controller'
import { NotificationsController } from './controllers/notifications.controller'
import { NotificationService } from './notifications/notification.service'
import { AdminNotification } from './notifications/entities/admin-notification.entity'

import { BossModule } from '../boss/boss.module'
import { GuildModule } from '../guild/guild.module'
import { KillLogModule } from '../kill-log/kill-log.module'
import { CustomBossModule } from '../custom-boss/custom-boss.module'
import { SettingsLogModule } from '../settings-log/settings-log.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([AdminNotification]),
    BossModule,
    GuildModule,
    KillLogModule,
    CustomBossModule,
    SettingsLogModule,
  ],
  controllers: [
    ReadinessController,
    MaintenanceController,
    BoardController,
    OperationsController,
    RaidController,
    AuthController,
    GuildsController,
    NotificationsController,
  ],
  providers: [NotificationService],
})
export class ApiModule {}
