import { ToggleCommandDto } from '../dto'
import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common'
import { BotOwnerGuard } from '../guards/bot-owner.guard'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { CommandsService } from './commands.service'

@Controller('api/commands')
@UseGuards(SessionAuthGuard, BotOwnerGuard)
export class CommandsController {
  constructor(private readonly commandsService: CommandsService) {}

  @Get()
  async getCommands() {
    return this.commandsService.getAllCommands()
  }

  @Get('stats')
  async getStats() {
    return this.commandsService.getCommandStats()
  }

  @Get('guild/:guildId')
  async getGuildCommandStatuses(@Param('guildId') guildId: string) {
    return this.commandsService.getGuildCommandStatuses(guildId)
  }

  @Put(':name/toggle')
  async toggleCommand(
    @Param('name') name: string,
    @Body() body: ToggleCommandDto,
    @Req() req: any,
  ) {
    await this.commandsService.toggleCommand(
      name,
      body.enabled,
      body.guildId || null,
      req.user,
    )
    return { success: true }
  }
}
