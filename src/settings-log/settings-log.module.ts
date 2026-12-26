import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SettingsLog } from './entities/settings-log.entity'
import { SettingsLogService } from './settings-log.service'

@Module({
  imports: [TypeOrmModule.forFeature([SettingsLog])],
  providers: [SettingsLogService],
  exports: [SettingsLogService],
})
export class SettingsLogModule {}
