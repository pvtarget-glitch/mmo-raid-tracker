import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common'
import { SetupConfigService } from '../../setup/setup-config.service'
import { SessionIdentity } from '../auth/session.service'

@Injectable()
export class BotOwnerGuard implements CanActivate {
  constructor(private readonly setup: SetupConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()
    const user: SessionIdentity = request.user

    if (!user) {
      throw new ForbiddenException('Authentication required')
    }

    const ownerIds = this.setup.ownerIds

    if (!ownerIds.includes(user.sub)) {
      throw new ForbiddenException('Only bot owners can access this resource')
    }

    return true
  }
}
