import { Global, Module } from '@nestjs/common'
import { SessionService } from './session.service'
import { SessionAuthGuard } from '../guards/session-auth.guard'
@Global()
@Module({ providers: [SessionService, SessionAuthGuard], exports: [SessionService, SessionAuthGuard] })
export class SessionModule {}
