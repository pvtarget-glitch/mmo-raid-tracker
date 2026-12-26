import { Injectable, ExecutionContext } from '@nestjs/common'
import { NecordExecutionContext } from 'necord'
import { CommandsService } from '../../api/commands/commands.service'

@Injectable()
export class CommandEnabledGuard {
  constructor(private readonly commandsService: CommandsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const necordContext = NecordExecutionContext.create(context)
    const [interaction] = necordContext.getContext<'interactionCreate'>()

    if (!interaction.isChatInputCommand()) {
      return true
    }

    const commandName = interaction.commandName
    const guildId = interaction.guildId

    // Check if command is enabled
    const isEnabled = await this.commandsService.isCommandEnabled(
      commandName,
      guildId || undefined,
    )

    if (!isEnabled) {
      await interaction.reply({
        content:
          interaction.locale === 'ru'
            ? 'Команда отключена'
            : '⛔ This command is currently disabled.',
        flags: 64, // Ephemeral
      })
      return false
    }

    await this.commandsService.recordUsage(commandName)
    return true
  }
}
