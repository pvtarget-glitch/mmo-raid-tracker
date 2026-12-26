import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { StatsController } from './stats.controller'
import { StatsService } from './stats.service'
import { GuildConfig } from '../../guild/entities/guild-config.entity'
import { KillLog } from '../../kill-log/entities/kill-log.entity'
import { CustomBoss } from '../../custom-boss/entities/custom-boss.entity'
import { CacheModule } from '../../cache/cache.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([GuildConfig, KillLog, CustomBoss]),
    CacheModule,
  ],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
