import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { IsNull, Repository } from 'typeorm'
import { RedisCacheService } from '../../cache/redis-cache.service'
import { CommandStatus } from '../../discord/entities/command-status.entity'

import { SettingsAction } from '../../settings-log/entities/settings-log.entity'
import { SettingsLogService } from '../../settings-log/settings-log.service'

export interface CommandInfo {
  name: string
  description: string
  category: string
  globalEnabled: boolean
  usageCount: number
  lastUsed: Date | null
}

@Injectable()
export class CommandsService {
  // Define all available commands
  private readonly COMMANDS: Omit<
    CommandInfo,
    'globalEnabled' | 'usageCount' | 'lastUsed'
  >[] = [
    {
      name: 'default',
      description: 'Display preset timers',
      category: 'SETTINGS',
    },
    {
      name: 'signup',
      description: 'Raid roster and reminders',
      category: 'RAID',
    },
    { name: 'undo', description: 'Undo or edit TOD', category: 'RAID' },
    { name: 'tod', description: 'Record raid boss kill', category: 'RAID' },
    {
      name: 'custom-boss-add',
      description: 'Add a custom boss',
      category: 'CUSTOM',
    },
    {
      name: 'custom-boss-edit',
      description: 'Edit custom boss settings',
      category: 'CUSTOM',
    },
    {
      name: 'custom-boss-delete',
      description: 'Delete a custom boss',
      category: 'CUSTOM',
    },
    {
      name: 'custom-boss-list',
      description: 'List all custom bosses',
      category: 'CUSTOM',
    },
    {
      name: 'settings',
      description: 'View current boss settings',
      category: 'SETTINGS',
    },
    {
      name: 'setup',
      description: 'Set boss timers and alert role',
      category: 'SETTINGS',
    },
    {
      name: 'language',
      description: 'Change bot language',
      category: 'SETTINGS',
    },
    {
      name: 'audit',
      description: 'View settings change history',
      category: 'AUDIT',
    },
  ]

  constructor(
    @InjectRepository(CommandStatus)
    private readonly commandStatusRepo: Repository<CommandStatus>,

    private readonly settingsLogService: SettingsLogService,
    private readonly cacheService: RedisCacheService,
  ) {}

  /**
   * Get all commands with their status and usage statistics
   */
  async getAllCommands(): Promise<CommandInfo[]> {
    // Get all global command statuses
    const statuses = await this.commandStatusRepo.find({
      where: { guildId: IsNull() },
    })

    // Create a map for quick lookup
    const statusMap = new Map<string, boolean>()
    statuses.forEach((s) => statusMap.set(s.commandName, s.enabled))

    // Get usage statistics for commands that generate kill logs
    const usageStats = await this.getUsageStats()

    return this.COMMANDS.map((cmd) => ({
      ...cmd,
      globalEnabled: statusMap.get(cmd.name) ?? true, // Default to enabled
      usageCount: usageStats.get(cmd.name)?.count || 0,
      lastUsed: usageStats.get(cmd.name)?.lastUsed || null,
    }))
  }

  /**
   * Toggle command enabled/disabled status
   */
  async toggleCommand(
    commandName: string,
    enabled: boolean,
    guildId: string | null = null,
    user?: { sub: string; username: string },
  ): Promise<void> {
    await this.commandStatusRepo.manager.transaction(async (em) => {
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        commandName,
      ])
      const repo = em.getRepository(CommandStatus)
      const existing = await repo.findOneBy({
        commandName,
        guildId: guildId ?? IsNull(),
      })
      if (existing) await repo.update(existing.id, { enabled })
      else
        await repo.insert({
          commandName,
          enabled,
          guildId: guildId ?? undefined,
        })
    })
    await this.cacheService.del(
      `cmd:enabled:${guildId || 'global'}:${commandName}`,
    )

    // Логируем
    if (user) {
      await this.settingsLogService.log({
        guildId: guildId || 'global',
        guildName: guildId ? `Guild ${guildId}` : 'Global',
        action: SettingsAction.COMMAND_TOGGLE,
        targetBoss: commandName,
        oldValues: null,
        newValues: { enabled },
        userId: user.sub,
        userTag: user.username,
      })
    }
  }

  /**
   * Check if a command is enabled globally
   */
  async isCommandEnabled(
    commandName: string,
    guildId?: string,
  ): Promise<boolean> {
    // Проверяем кеш сначала
    const cacheKey = `cmd:enabled:${guildId || 'global'}:${commandName}`
    const cached = await this.cacheService.get(cacheKey)
    if (cached !== null) {
      return cached === 'true'
    }

    // Check guild-specific setting first
    if (guildId) {
      const guildStatus = await this.commandStatusRepo.findOne({
        where: { commandName, guildId },
      })
      if (guildStatus !== null) {
        await this.cacheService.set(cacheKey, String(guildStatus.enabled), 60)
        return guildStatus.enabled
      }
    }

    // Fall back to global setting
    const globalStatus = await this.commandStatusRepo.findOne({
      where: { commandName, guildId: IsNull() } as any,
    })

    const result = globalStatus?.enabled ?? true
    await this.cacheService.set(cacheKey, String(result), 60)
    return result
  }

  async recordUsage(commandName: string) {
    await this.commandStatusRepo.manager.transaction(async (em) => {
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        commandName,
      ])
      const repo = em.getRepository(CommandStatus)
      const result = await repo.update(
        { commandName, guildId: IsNull() },
        { usageCount: () => 'usage_count + 1', lastUsedAt: new Date() },
      )
      if (!result.affected)
        await repo.insert({
          commandName,
          usageCount: 1,
          lastUsedAt: new Date(),
        })
    })
  }
  private async getUsageStats() {
    const rows = await this.commandStatusRepo.findBy({ guildId: IsNull() })
    return new Map(
      rows.map((r) => [
        r.commandName,
        { count: r.usageCount, lastUsed: r.lastUsedAt },
      ]),
    )
  }
  /**
   * Get command usage statistics
   */
  async getCommandStats(): Promise<
    Array<{ name: string; usageCount: number; lastUsed: Date | null }>
  > {
    const usageStats = await this.getUsageStats()

    return this.COMMANDS.map((cmd) => ({
      name: cmd.name,
      usageCount: usageStats.get(cmd.name)?.count || 0,
      lastUsed: usageStats.get(cmd.name)?.lastUsed || null,
    }))
  }

  /**
   * Get command statuses for a specific guild
   */
  async getGuildCommandStatuses(
    guildId: string,
  ): Promise<Array<{ commandName: string; enabled: boolean }>> {
    const statuses = await this.commandStatusRepo.find({
      where: { guildId },
    })

    return statuses
      .filter((s) => this.getCommandNames().includes(s.commandName))
      .map((s) => ({
        commandName: s.commandName,
        enabled: s.enabled,
      }))
  }

  getCommandNames(): string[] {
    return this.COMMANDS.map((cmd) => cmd.name)
  }
}
