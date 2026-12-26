import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CacheModule } from '../../cache/cache.module'
import { CommandStatus } from '../../discord/entities/command-status.entity'
import { KillLog } from '../../kill-log/entities/kill-log.entity'
import { SettingsLogModule } from '../../settings-log/settings-log.module'
import { CommandsController } from './commands.controller'
import { CommandsService } from './commands.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([CommandStatus, KillLog]),
    SettingsLogModule,
    CacheModule,
  ],
  controllers: [CommandsController],
  providers: [CommandsService],
  exports: [CommandsService],
})
export class CommandsModule {}
