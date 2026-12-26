import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common'
import { SetupConfigService } from '../../setup/setup-config.service'
import { SessionIdentity } from '../auth/session.service'

import { Client } from 'discord.js'

@Injectable()
export class GuildOwnerGuard implements CanActivate {

  constructor(
    private client: Client,
    private readonly setup: SetupConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest()
    const user: SessionIdentity = req.user
    const guildId = req.params.guildId

    if (!guildId || !user) throw new ForbiddenException('No guild access')

    const guild = this.client.guilds.cache.get(guildId)
    if (!guild) throw new ForbiddenException()

    // Bot owner has full access to any installed guild
    if (this.setup.ownerIds.includes(user.sub)) {
      req._isBotOwner = true
      return true
    }

    const member = await guild.members
      .fetch({ user: user.sub, force: true })
      .catch(() => null)
    if (!member?.permissions.has('Administrator'))
      throw new ForbiddenException('Administrator required')
    return true
  }
}
