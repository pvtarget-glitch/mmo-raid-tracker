import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CacheModule } from '../cache/cache.module'
import { GuildConfig } from './entities/guild-config.entity'
import { GuildService } from './guild.service'

@Module({
  imports: [TypeOrmModule.forFeature([GuildConfig]), CacheModule],
  providers: [GuildService],
  exports: [GuildService],
})
export class GuildModule {}
