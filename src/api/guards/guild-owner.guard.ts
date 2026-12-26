import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SessionIdentity } from '../auth/session.service'

import { Client } from 'discord.js'

@Injectable()
export class GuildOwnerGuard implements CanActivate {
  private readonly ownerIds: string[]

  constructor(
    private client: Client,
    private readonly cfg: ConfigService,
  ) {
    this.ownerIds = (cfg.get('BOT_OWNER_IDS', '') as string)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest()
    const user: SessionIdentity = req.user
    const guildId = req.params.guildId

    if (!guildId || !user) throw new ForbiddenException('No guild access')

    const guild = this.client.guilds.cache.get(guildId)
    if (!guild) throw new ForbiddenException()

    // Bot owner has full access to any installed guild
    if (this.ownerIds.includes(user.sub)) {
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
