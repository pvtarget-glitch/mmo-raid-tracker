import { CanActivate, ExecutionContext, Global, Injectable, Module, ServiceUnavailableException } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { SetupConfigService } from './setup-config.service'
import { SetupController } from './setup.controller'

@Injectable()
class InitialSetupGuard implements CanActivate {
  constructor(private readonly setup: SetupConfigService) {}
  canActivate(ctx: ExecutionContext) {
    if (ctx.getType() !== 'http') return true
    const path = ctx.switchToHttp().getRequest().path.toLowerCase()
    if (path === '/api/ready' || path.startsWith('/api/setup/')) return true
    if (!this.setup.completed) throw new ServiceUnavailableException('Initial setup required')
    return true
  }
}
@Global()
@Module({
  controllers: [SetupController],
  providers: [SetupConfigService, { provide: APP_GUARD, useClass: InitialSetupGuard }],
  exports: [SetupConfigService],
})
export class SetupModule {}
