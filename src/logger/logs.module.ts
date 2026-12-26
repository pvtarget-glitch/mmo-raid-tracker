import { Module } from '@nestjs/common'
import { LogsController } from './logs.controller'
import { LogsService } from './logs.service'
import { BruteForceMonitorService } from './brute-force-monitor.service'
import { TelegramModule } from '../telegram/telegram.module'

@Module({
  imports: [TelegramModule],
  controllers: [LogsController],
  providers: [LogsService, BruteForceMonitorService],
  exports: [LogsService],
})
export class LogsModule {}
