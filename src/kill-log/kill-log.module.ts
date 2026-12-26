import { CacheModule } from '../cache/cache.module'
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { KillLog } from './entities/kill-log.entity'
import { KillLogService } from './kill-log.service'

@Module({
  imports: [TypeOrmModule.forFeature([KillLog]), CacheModule],
  providers: [KillLogService],
  exports: [KillLogService],
})
export class KillLogModule {}
