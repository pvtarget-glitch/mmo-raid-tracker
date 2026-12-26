import { checkImage, legacyBundledImage, Profile } from '../../common/profile'
import {
  SetLanguageDto,
  UpsertBossSettingsDto,
  CreateCustomBossDto,
  UpdateCustomBossDto,
} from '../dto'
import {
  BadRequestException,
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  Logger,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Client } from 'discord.js'

import { SessionAuthGuard } from '../guards/session-auth.guard'
import { GuildOwnerGuard } from '../guards/guild-owner.guard'
import { SessionIdentity } from '../auth/session.service'
import { GuildService } from '../../guild/guild.service'
import { BossService } from '../../boss/boss.service'
import { CustomBossService } from '../../custom-boss/custom-boss.service'
import { KillLogService } from '../../kill-log/kill-log.service'
import { SettingsLogService } from '../../settings-log/settings-log.service'
import { SettingsAction } from '../../settings-log/entities/settings-log.entity'
import { RedisCacheService } from '../../cache/redis-cache.service'

@Controller('api/guilds')
@UseGuards(SessionAuthGuard)
export class GuildsController {
  private readonly logger = new Logger(GuildsController.name)
  private readonly ownerIds: string[]

  constructor(
    private readonly guildService: GuildService,
    private readonly bossService: BossService,
    private readonly customBossService: CustomBossService,
    private readonly killLogService: KillLogService,
    private readonly settingsLogService: SettingsLogService,
    private readonly cache: RedisCacheService,
    private readonly client: Client,
    private readonly cfg: ConfigService,
  ) {
    this.ownerIds = (cfg.get('BOT_OWNER_IDS', '') as string)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }

  private validateProfile(
    id: string,
    body: Profile & { mentionRoleId?: string | null },
  ) {
    if (legacyBundledImage(body.imageUrl)) body.imageUrl = null
    checkImage(id, body.imageUrl)
    if (body.mentionRoleId) {
      const role = this.client.guilds.cache
        .get(id)
        ?.roles.cache.get(body.mentionRoleId)
      if (!role || role.managed || role.id === id)
        throw new BadRequestException('Invalid role')
    }
  }
  private isBotOwner(user: SessionIdentity): boolean {
    return this.ownerIds.includes(user.sub)
  }

  /** Список гильдий — bot owner видит ВСЕ, обычный юзер только свои */
  @Get()
  async listGuilds(@Req() req: any) {
    const user: SessionIdentity = req.user

    if (this.isBotOwner(user)) {
      // Bot owner видит все серверы где установлен бот
      return [...this.client.guilds.cache.values()].map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.icon,
        owner: false,
        memberCount: g.memberCount,
        isBotOwnerView: true,
      }))
    }

    // OAuth is an identity proof; current Discord permissions are authoritative.
    const candidates = user.guilds.filter(g => this.client.guilds.cache.has(g.id))
    const result = []
    for (let offset=0; offset<candidates.length; offset+=5) {
      const group = await Promise.all(candidates.slice(offset,offset+5).map(async g => {
        const dg = this.client.guilds.cache.get(g.id)
        const member = await dg?.members.fetch({ user: user.sub, force: true }).catch(() => null)
        return dg && member?.permissions.has('Administrator') ? {
          id: dg.id, name: dg.name, icon: dg.icon, owner: dg.ownerId === user.sub,
          memberCount: dg.memberCount, isBotOwnerView: false,
        } : null
      }))
      result.push(...group.filter(Boolean))
    }
    return result
  }

  /** Дашборд одной гильдии */
  @Get(':guildId')
  @UseGuards(GuildOwnerGuard)
  async getGuild(@Param('guildId') guildId: string) {
    const config = await this.guildService.findOrCreate(
      guildId,
      this.client.guilds.cache.get(guildId)?.name ?? '',
    )
    const discordGuild = this.client.guilds.cache.get(guildId)
    return {
      config,
      memberCount: discordGuild?.memberCount ?? 0,
      name: discordGuild?.name ?? config.guildName,
      icon: discordGuild?.iconURL() ?? null,
    }
  }

  // ─── Language ─────────────────────────────────────────

  @Put(':guildId/language')
  @UseGuards(GuildOwnerGuard)
  async setLanguage(
    @Param('guildId') guildId: string,
    @Body() body: SetLanguageDto,
  ) {
    await this.guildService.setLanguage(guildId, body.language)
    return { success: true, language: body.language }
  }

  // ─── Boss Settings ────────────────────────────────────

  @Get(':guildId/boss-settings')
  @UseGuards(GuildOwnerGuard)
  async getBossSettings(@Param('guildId') guildId: string) {
    const custom = await this.bossService.getAllForGuild(guildId)
    const defaults = await this.bossService.defaults(guildId)
    return {
      defaults,
      overrides: custom.filter((c) =>
        Object.prototype.hasOwnProperty.call(defaults, c.bossName),
      ),
    }
  }

  @Put(':guildId/boss-settings')
  @UseGuards(GuildOwnerGuard)
  async upsertBossSettings(
    @Param('guildId') guildId: string,
    @Body() body: UpsertBossSettingsDto,
    @Req() req: any,
  ) {
    if (
      !Object.prototype.hasOwnProperty.call(
        await this.bossService.defaults(guildId),
        body.bossName,
      )
    )
      throw new BadRequestException()
    const user: SessionIdentity = req.user
    this.validateProfile(guildId, body)
    const { bossName, respawnHours, spawnWindowHours, ...extra } = body
    await this.bossService.upsert(
      guildId,
      bossName,
      respawnHours,
      spawnWindowHours,
      extra,
    )
    await this.settingsLogService.log({
      guildId,
      guildName: this.client.guilds.cache.get(guildId)?.name ?? '',
      action: SettingsAction.BOSS_SETUP,
      targetBoss: body.bossName,
      oldValues: null,
      newValues: body,
      userId: user.sub,
      userTag: user.username,
    })

    return { success: true }
  }

  @Delete(':guildId/boss-settings/:bossName')
  @UseGuards(GuildOwnerGuard)
  async deleteBossSettings(
    @Param('guildId') guildId: string,
    @Param('bossName') bossName: string,
  ) {
    this.logger.log(
      `Deleting boss settings: guildId=${guildId}, bossName=${bossName}`,
    )
    const deleted = await this.bossService.delete(guildId, bossName)
    if (!deleted) {
      this.logger.warn(
        `Boss settings not found: guildId=${guildId}, bossName=${bossName}`,
      )
    }
    return { success: deleted }
  }

  // ─── Custom Bosses ────────────────────────────────────

  @Get(':guildId/custom-bosses')
  @UseGuards(GuildOwnerGuard)
  async getCustomBosses(@Param('guildId') guildId: string) {
    return this.customBossService.findByGuild(guildId)
  }

  @Post(':guildId/custom-bosses')
  @UseGuards(GuildOwnerGuard)
  async createCustomBoss(
    @Param('guildId') guildId: string,
    @Body() body: CreateCustomBossDto,
    @Req() req: any,
  ) {
    const user: SessionIdentity = req.user
    this.validateProfile(guildId, body)
    const boss = await this.customBossService.create({
      ...body,
      guildId,
      bossName: body.bossName,
      displayName: body.displayName,
      respawnHours: body.respawnHours,
      spawnWindowHours: body.spawnWindowHours ?? 4,
      mentionRoleId: body.mentionRoleId,
      trackDrop: body.trackDrop,
      dropLabel: body.dropLabel,
      createdById: user.sub,
      createdByTag: user.username,
    })

    await this.settingsLogService.log({
      guildId,
      guildName: this.client.guilds.cache.get(guildId)?.name ?? '',
      action: SettingsAction.CUSTOM_BOSS_CREATE,
      targetBoss: body.bossName,
      oldValues: null,
      newValues: body,
      userId: user.sub,
      userTag: user.username,
    })

    await this.cache.invalidateGuild(guildId)
    return boss
  }

  @Put(':guildId/custom-bosses/:bossName')
  @UseGuards(GuildOwnerGuard)
  async updateCustomBoss(
    @Param('guildId') guildId: string,
    @Param('bossName') bossName: string,
    @Body() body: UpdateCustomBossDto,
    @Req() req: any,
  ) {
    const user: SessionIdentity = req.user
    this.validateProfile(guildId, body)
    const updated = await this.customBossService.update(guildId, bossName, body)
    if (!updated) return { error: 'Not found' }

    await this.settingsLogService.log({
      guildId,
      guildName: this.client.guilds.cache.get(guildId)?.name ?? '',
      action: SettingsAction.CUSTOM_BOSS_EDIT,
      targetBoss: bossName,
      oldValues: null,
      newValues: body,
      userId: user.sub,
      userTag: user.username,
    })

    await this.cache.invalidateGuild(guildId)
    return updated
  }

  @Delete(':guildId/custom-bosses/:bossName')
  @UseGuards(GuildOwnerGuard)
  async deleteCustomBoss(
    @Param('guildId') guildId: string,
    @Param('bossName') bossName: string,
    @Req() req: any,
  ) {
    const user: SessionIdentity = req.user
    await this.customBossService.delete(guildId, bossName)

    await this.settingsLogService.log({
      guildId,
      guildName: this.client.guilds.cache.get(guildId)?.name ?? '',
      action: SettingsAction.CUSTOM_BOSS_DELETE,
      targetBoss: bossName,
      oldValues: null,
      newValues: null,
      userId: user.sub,
      userTag: user.username,
    })

    await this.cache.invalidateGuild(guildId)
    return { success: true }
  }

  // ─── Kill Logs ────────────────────────────────────────

  @Get(':guildId/kill-logs')
  @UseGuards(GuildOwnerGuard)
  async getKillLogs(@Param('guildId') guildId: string) {
    return this.killLogService.getRecentByGuild(guildId, 50)
  }

  // ─── Audit ────────────────────────────────────────────

  @Get(':guildId/audit')
  @UseGuards(GuildOwnerGuard)
  async getAudit(@Param('guildId') guildId: string) {
    return this.settingsLogService.getRecentByGuild(guildId, 30)
  }
}
