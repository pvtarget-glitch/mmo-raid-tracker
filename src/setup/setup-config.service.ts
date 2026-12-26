import { Injectable, GoneException, Logger, OnApplicationBootstrap, OnApplicationShutdown, ServiceUnavailableException } from '@nestjs/common'
import { Client } from 'discord.js'
import { DataSource } from 'typeorm'
import { closeSync, constants, existsSync, fsyncSync, openSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { Secrets, sealSecrets, unsealSecrets } from './crypto'
import { secretFile, stateDir } from './state'
import { protectSecret } from '../logger/redact'

@Injectable()
export class SetupConfigService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SetupConfigService.name)
  private config?: Readonly<Secrets & { clientId: string; ownerIds: readonly string[] }>
  private retry?: NodeJS.Timeout
  private inFlight = false
  private stopped = false
  private loggedIn = false
  constructor(private readonly db: DataSource, private readonly client: Client) {
    client.on('error', () => this.logger.warn('Discord gateway error'))
  }
  get completed() { return !!this.config }
  get current() {
    if (!this.config) throw new ServiceUnavailableException('Initial setup required')
    return this.config
  }
  get ownerIds() { return this.config?.ownerIds ?? [] }
  get telegramToken() { return this.config?.telegramToken }
  get telegramChatId() { return this.config?.telegramChatId }

  async status() {
    const [row] = await this.db.query('SELECT is_completed FROM setup_config WHERE id=1')
    if (!row) throw new ServiceUnavailableException('Setup state unavailable')
    return !!row.is_completed
  }
  async assertOpen() {
    if (this.completed || await this.status()) throw new GoneException('Initial setup is already complete')
  }

  async onApplicationBootstrap() {
    const [row] = await this.db.query('SELECT * FROM setup_config WHERE id=1')
    if (!row) throw new Error('Setup state unavailable')
    if (row.is_completed) {
      this.accept(row)
      this.scheduleStart()
    } else {
      if (existsSync(join(stateDir(), 'setup-completed')))
        throw new Error('Completed state marker does not match the database; restore the matching backup')
      protectSecret(secretFile('code'))
    }
  }

  async complete(clientId: string, ownerIds: string[], secrets: Secrets, authorized: () => Promise<void>) {
    const encrypted = sealSecrets(secrets)
    await this.db.transaction(async manager => {
      const [row] = await manager.query('SELECT is_completed FROM setup_config WHERE id=1 FOR UPDATE')
      if (!row || row.is_completed) throw new GoneException('Initial setup is already complete')
      await authorized()
      await manager.query('UPDATE setup_config SET is_completed=true,encrypted_secrets=$1,client_id=$2,owner_ids=$3,completed_at=now() WHERE id=1',
        [encrypted, clientId, ownerIds])
    })
    // Only the transaction winner initializes the gateway. The durable DB flag prevents replay even after a crash.
    this.accept({encrypted_secrets: encrypted, client_id: clientId, owner_ids: ownerIds})
    this.scheduleStart()
  }

  private accept(row: any) {
    const secrets = unsealSecrets(row.encrypted_secrets)
    if (!/^\d{16,20}$/.test(row.client_id) || !Array.isArray(row.owner_ids) ||
        !row.owner_ids.every((id: unknown) => typeof id === 'string' && /^\d{16,20}$/.test(id)))
      throw new Error('Invalid stored setup configuration')
    for (const v of Object.values(secrets)) protectSecret(v)
    this.config = Object.freeze({ ...secrets, clientId: row.client_id, ownerIds: Object.freeze([...row.owner_ids]) })
    try {
      // Write the marker before deleting the code. Completed DB state always wins after a crash.
      const marker = join(stateDir(), 'setup-completed')
      if (!existsSync(marker)) {
        const fd = openSync(marker, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600)
        try { fsyncSync(fd) } finally { closeSync(fd) }
      }
      try { unlinkSync(join(stateDir(), 'setup-code')) } catch (e: any) { if (e?.code !== 'ENOENT') throw e }
      const dir = openSync(stateDir(), constants.O_RDONLY)
      try { fsyncSync(dir) } finally { closeSync(dir) }
    } catch { this.logger.warn('Setup completed; state cleanup will be retried on restart') }
  }

  private scheduleStart(delay = 0) {
    if (this.stopped || !this.config || this.inFlight || this.loggedIn || this.retry) return
    this.retry = setTimeout(() => {
      this.retry = undefined
      void this.start().catch(() => this.logger.warn('Discord startup failed'))
    }, delay)
    this.retry.unref()
  }
  private async start() {
    if (!this.config || this.stopped || this.inFlight || this.loggedIn) return
    this.inFlight = true
    try {
      await this.client.login(this.config.discordToken)
      if (!this.stopped) this.loggedIn = true
    } catch {
      this.logger.warn('Discord login unavailable; retry in 30 seconds')
      try { await this.client.destroy() } catch {}
    } finally {
      this.inFlight = false
      if (!this.loggedIn) this.scheduleStart(30000)
    }
  }
  onApplicationShutdown() {
    this.stopped = true
    if (this.retry) clearTimeout(this.retry)
  }
}
