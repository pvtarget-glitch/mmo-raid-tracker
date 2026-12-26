import { KillLogModule } from '../kill-log/kill-log.module'
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CustomBossService } from './custom-boss.service'
import { CustomBoss } from './entities/custom-boss.entity'

@Module({
  imports: [TypeOrmModule.forFeature([CustomBoss]), KillLogModule],
  providers: [CustomBossService],
  exports: [CustomBossService],
})
export class CustomBossModule {}
