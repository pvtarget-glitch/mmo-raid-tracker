import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SessionIdentity } from '../auth/session.service'

@Injectable()
export class BotOwnerGuard implements CanActivate {
  constructor(private readonly cfg: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()
    const user: SessionIdentity = request.user

    if (!user) {
      throw new ForbiddenException('Authentication required')
    }

    const ownerIds = (this.cfg.get('BOT_OWNER_IDS', '') as string)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (!ownerIds.includes(user.sub)) {
      throw new ForbiddenException('Only bot owners can access this resource')
    }

    return true
  }
}
