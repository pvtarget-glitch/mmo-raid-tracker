import { BossModule } from '../boss/boss.module'
import { KillLogModule } from '../kill-log/kill-log.module'
import { CommandsModule } from '../api/commands/commands.module'
import { ChannelHelper } from '../discord/helpers/channel.helper'
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { KillLog } from '../kill-log/entities/kill-log.entity'
import { GuildModule } from '../guild/guild.module'
import { SpawnNotifierService } from './spawn-notifier.service'

@Module({
  imports: [
    BossModule,
    KillLogModule,
    CommandsModule,
    TypeOrmModule.forFeature([KillLog]),
    GuildModule,
  ],
  providers: [ChannelHelper, SpawnNotifierService],
})
export class SpawnNotifierModule {}
