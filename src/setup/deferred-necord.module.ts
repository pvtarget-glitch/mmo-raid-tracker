import { Global, Module } from '@nestjs/common'
import { NecordModule } from 'necord'

// The library still installs its ordinary Client, explorers, command registration and shutdown hooks.
// Only the eager login hook is deferred, until SetupConfigService has loaded a committed configuration.
@Global()
@Module({})
export class DeferredNecordModule extends NecordModule {
  override async onApplicationBootstrap(): Promise<string> { return '' }
}
