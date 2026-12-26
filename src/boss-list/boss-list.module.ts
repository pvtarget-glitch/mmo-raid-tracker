// src/boss-list/boss-list.module.ts
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { KillLog } from '../kill-log/entities/kill-log.entity'
import { CustomBossListService } from './custom-boss-list.service'
import { GuildModule } from '../guild/guild.module'
import { I18nModule } from '../i18n/i18n.module'
import { CacheModule } from '../cache/cache.module'
import { CustomBossModule } from '../custom-boss/custom-boss.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([KillLog]),
    GuildModule,
    I18nModule,
    CacheModule,
    CustomBossModule,
  ],
  providers: [CustomBossListService],
  exports: [CustomBossListService],
})
export class BossListModule {}
