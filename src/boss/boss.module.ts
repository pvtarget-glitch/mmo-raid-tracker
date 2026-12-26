import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { BossSettings } from './entities/boss-settings.entity'
import { BossService } from './boss.service'
import { CustomBossModule } from '../custom-boss/custom-boss.module'

@Module({
  imports: [TypeOrmModule.forFeature([BossSettings]), CustomBossModule],
  providers: [BossService],
  exports: [BossService],
})
export class BossModule {}
