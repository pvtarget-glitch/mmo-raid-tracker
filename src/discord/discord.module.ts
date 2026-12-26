import { RaidAutocomplete } from './commands/raid.autocomplete'
import { Module } from '@nestjs/common'
import { CacheModule } from '../cache/cache.module'

import { CommandsModule } from '../api/commands/commands.module'
import { BossModule } from '../boss/boss.module'
import { CustomBossModule } from '../custom-boss/custom-boss.module'
import { GuildModule } from '../guild/guild.module'
import { KillLogModule } from '../kill-log/kill-log.module'
import { SettingsLogModule } from '../settings-log/settings-log.module'

import { BossListModule } from '../boss-list/boss-list.module'
import { AuditCommand } from './commands/audit.command'
import { CustomBossAutocomplete } from './commands/custom-boss.autocomplete'
import { CustomBossCommands } from './commands/custom-boss.commands'
import { DefaultCommand } from './commands/default.command'
import { LanguageCommand } from './commands/language.command'
import { SettingsCommand } from './commands/settings.command'
import { SetupCommand } from './commands/setup.command'
import { SignupCommand } from './commands/signup.command'
import { UndoCommand } from './commands/undo.command'
import { TodCommand } from './commands/tod.command'
import { GuildEvents } from './events/guild.events'
import { CommandEnabledGuard } from './guards/command-enabled.guard'
import { ChannelHelper } from './helpers/channel.helper'

@Module({
  imports: [
    CacheModule,
    BossModule,
    GuildModule,
    KillLogModule,
    CustomBossModule,
    SettingsLogModule,
    BossListModule,
    CommandsModule,
  ],
  providers: [
    RaidAutocomplete,
    // Commands
    SignupCommand,
    UndoCommand,
    TodCommand,
    SetupCommand,
    SettingsCommand,
    DefaultCommand,
    CustomBossCommands,
    CustomBossAutocomplete,
    AuditCommand,
    LanguageCommand,

    // Events
    GuildEvents,

    // Helpers
    ChannelHelper,

    // Guards
    CommandEnabledGuard,
  ],
})
export class DiscordBotModule {}
