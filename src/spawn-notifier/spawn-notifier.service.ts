import { publicOrigin } from '../api/auth/origin'
import { SetupConfigService } from '../setup/setup-config.service'
import { applyProfile } from '../discord/embeds/embed-builders'
import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { Context, ContextOf, On } from 'necord'
import {
  Client,
  Guild,
  TextChannel,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Message,
} from 'discord.js'
import { DataSource, IsNull, MoreThan, Not } from 'typeorm'
import { BossService } from '../boss/boss.service'
import { GuildService } from '../guild/guild.service'
import { GuildConfig } from '../guild/entities/guild-config.entity'
import { Attendance, Subscription } from '../raid/raid.entity'
import { KillLog } from '../kill-log/entities/kill-log.entity'
import { raidWindow } from '../common/plan'
import { KillLogService } from '../kill-log/kill-log.service'
import { ChannelHelper } from '../discord/helpers/channel.helper'
import { TelegramService } from '../telegram/telegram.service'
import { CommandsService } from '../api/commands/commands.service'
import { createHash } from 'crypto'

type Boss = Awaited<ReturnType<BossService['getGuildBossPool']>>[number]
const stamp = (date: Date) => `<t:${Math.floor(+date / 1000)}:R>`
export function stage(log: KillLog, now = Date.now()) {
  const left = +log.windowStart - now
  if (log.closedAt || +log.windowEnd <= now) return -1
  return left <= 0 ? 0 : left <= 900000 ? 15 : left <= 3600000 ? 60 : 99
}
const labels = (ru: boolean) =>
  ru
    ? {
        ru,
        actions: [
          '✅ Убили мы',
          '❌ Убил противник',
          '🔔 Напомнить мне',
          '⚔️ Я на месте',
        ],
        minutes: 'Минут назад',
        joined: 'Отметились на месте',
        closed: 'Окно закрыто или данные неверны',
        saved: 'Записано',
        sub: 'Уведомления включены',
        off: 'Уведомления выключены',
        open: 'Окно открыто до',
        soon: 'Начало окна',
        board: [
          '🟡 В ОКНЕ СПАВНА',
          '🔴 В БЛИЖАЙШИЕ 24 ЧАСА',
          '⚪ НЕТ АКТИВНОГО ТАЙМЕРА',
          '⚪ ПОЗЖЕ',
        ],
      }
    : {
        ru,
        actions: [
          '✅ Ally kill',
          '❌ Enemy kill',
          '🔔 Remind me',
          '⚔️ Check in',
        ],
        minutes: 'Minutes ago',
        joined: 'Checked in',
        closed: 'Window closed or invalid input',
        saved: 'Recorded',
        sub: 'Reminders enabled',
        off: 'Reminders disabled',
        open: 'Window open until',
        soon: 'Window starts',
        board: [
          '🟡 IN WINDOW',
          '🔴 NEXT 24 HOURS',
          '⚪ NO ACTIVE TIMER',
          '⚪ LATER',
        ],
      }
type Labels = ReturnType<typeof labels>
@Injectable()
export class SpawnNotifierService {
  private logger = new Logger(SpawnNotifierService.name)
  private running = false
  private hashes = new Map<string, string>()
  private boards = new Set<string>()
  constructor(
    private db: DataSource,
    private bosses: BossService,
    private guilds: GuildService,
    private client: Client,
    private channels: ChannelHelper,
    private kills: KillLogService,
    private telegram: TelegramService,
    private setup: SetupConfigService,
    private commands: CommandsService,
  ) {}
  private flushing = false
  @Cron('*/30 * * * * *')
  async flushTelegram() {
    if (!this.setup.completed || !this.telegram.isConfigured) return
    if (this.flushing) return
    this.flushing = true
    try {
      await this.deliver()
    } finally {
      this.flushing = false
    }
  }
  private async deliver() {
    const queue = await this.db.query(
      `SELECT q.*,g.telegram_chat_id,g.telegram_thread_id,k.closed_at,k.window_end,k.notice_stage FROM telegram_queue q JOIN kill_logs k ON k.id=q.log_id LEFT JOIN guild_configs g ON g.guild_id=k.guild_id WHERE due<=now() ORDER BY due LIMIT 20`,
    )
    for (const item of queue) {
      const stale =
        item.closed_at ||
        item.window_end <= new Date() ||
        item.stage !== item.notice_stage ||
        item.chat !== item.telegram_chat_id ||
        item.topic !== item.telegram_thread_id
      if (
        stale ||
        (await this.telegram.clan(
          { telegramChatId: item.chat, telegramThreadId: item.topic },
          item.body,
        )) ||
        item.attempts >= 5
      ) {
        await this.db.query(
          'DELETE FROM telegram_queue WHERE log_id=$1 AND stage=$2',
          [item.log_id, item.stage],
        )
        if (!stale && item.attempts >= 5)
          this.logger.warn('Telegram retry limit reached for ' + item.log_id)
      } else
        await this.db.query(
          "UPDATE telegram_queue SET attempts=attempts+1,due=now()+interval '30 seconds'*power(2,attempts) WHERE log_id=$1 AND stage=$2",
          [item.log_id, item.stage],
        )
    }
  }
  @Cron('0 17 3 * * *')
  async cleanUploads() {
    // Preserve user uploads by default; pruning is an opt-in maintenance policy.
    if (!this.setup.completed || process.env.PRUNE_UNUSED_UPLOADS !== '1') return
    const fs = await import('node:fs/promises')
    const root = 'uploads/bosses'
    for (const dir of await fs
      .readdir(root, { withFileTypes: true })
      .catch(() => [])) {
      if (!dir.isDirectory() || !/^\d{16,20}$/.test(dir.name)) continue
      for (const file of await fs.readdir(root + '/' + dir.name).catch(() => [])) {
        if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(png|jpeg|webp|gif)$/.test(file)) continue
        const path = root + '/' + dir.name + '/' + file
        const stat = await fs.lstat(path).catch(() => null)
        if (!stat?.isFile() || Date.now() - stat.mtimeMs < 7 * 86400000)
          continue
        const used = await this.db.query(
          'SELECT 1 FROM boss_settings WHERE image_url IN ($1,$2) UNION ALL SELECT 1 FROM custom_bosses WHERE image_url IN ($1,$2)',
          ['/' + path, new URL('/' + path, publicOrigin().origin).href],
        )
        if (!used.length)
          await fs
            .unlink(path)
            .catch(() => this.logger.warn('Image cleanup failed'))
      }
    }
  }
  @Cron('*/1 * * * *')
  async tick() {
    if (this.running || !this.client.isReady()) return
    this.running = true
    try {
      for (const guild of this.client.guilds.cache.values()) {
        try {
          const cfg = await this.guilds.findOrCreate(guild.id, guild.name)
          const pool = await this.bosses.getGuildBossPool(guild.id)
          const t = labels(cfg.language === 'ru')
          const tracked = await this.db.getRepository(KillLog).find({
            where: { guildId: guild.id, noticeIds: Not(IsNull()) },
            withDeleted: true,
          })
          for (const log of tracked)
            if (!pool.some((b) => b.log?.id === log.id))
              await this.close(guild, log)
          for (const boss of pool) {
            if (!boss.log && boss.plan && boss.plan.mode !== 'interval') {
              const last = (
                await this.kills.getRecentByBoss(guild.id, boss.bossName, 1)
              )[0]
              const todUtc = new Date(
                Math.max(
                  Date.now() - boss.spawnWindowHours * 3600000,
                  +(last?.todUtc ?? 0),
                ),
              )
              const w = raidWindow(boss, todUtc)
              if (+w.windowEnd > Date.now())
                boss.log = await this.kills.create({
                  guildId: guild.id,
                  guildName: guild.name,
                  bossName: boss.bossName,
                  whoKilled: 'Scheduled',
                  reportedById: 'system',
                  reportedByTag: 'Schedule',
                  dropResult: '',
                  respawnHours: boss.respawnHours,
                  offsetMinutes: 0,
                  todUtc,
                  ...w,
                })
            }
            const log = boss.log
            if (!log) continue
            const next = stage(log)
            if (next < 0 || next >= log.noticeStage) continue
            try {
              await this.notify(guild, boss, log, next, t, cfg)
            } catch {
              this.logger.warn('Spawn delivery failed ' + log.id)
            }
          }
          if (new Date().getMinutes() % 2 === 0 || !cfg.boardId)
            await this.board(guild, cfg, pool, t)
        } catch {
          this.logger.warn('Raid refresh failed ' + guild.id)
        }
      }
    } finally {
      this.running = false
    }
  }
  private async messages(guild: Guild, log: KillLog) {
    const messages: Message[] = []
    for (const key of log.noticeIds ?? []) {
      const [channelId, id] = key.split(':')
      const ch = guild.channels.cache.get(channelId)
      if (ch?.type !== ChannelType.GuildText) continue
      const msg = await ch.messages.fetch(id).catch(() => null)
      if (msg) messages.push(msg)
    }
    return messages
  }
  private async close(guild: Guild, log: KillLog) {
    for (const msg of await this.messages(guild, log))
      await msg
        .edit({
          components: [],
          content: null,
          embeds: [
            EmbedBuilder.from(msg.embeds[0])
              .setColor(0x696969)
              .setDescription('🔒 ' + log.bossName),
          ],
        })
        .catch(() => {})
    await this.db.getRepository(KillLog).update(log.id, { noticeIds: null })
  }
  private async card(b: Boss, log: KillLog, n: number, t: Labels) {
    const users = await this.db
      .getRepository(Attendance)
      .findBy({ guildId: log.guildId, killLogId: log.id })
    const embed = new EmbedBuilder()
      .setTitle(b.displayName)
      .setColor(n === 0 ? 0xef4444 : n === 15 ? 0xf59e0b : 0x22c55e)
      .setDescription(
        n === 0
          ? t.open + ' ' + stamp(log.windowEnd)
          : t.soon + ' ' + stamp(log.windowStart),
      )
      .addFields({
        name: t.joined + ' (' + users.length + ')',
        value:
          users
            .slice(0, 40)
            .map((u) => '<@' + u.userId + '>')
            .join(' ') || '—',
      })
    applyProfile(embed, b, t.ru, log.guildId)
    const row = new ActionRowBuilder<ButtonBuilder>()
    for (const [idx, action] of ['Ally', 'Enemy', 'dm', 'join'].entries()) {
      row.addComponents(
        new ButtonBuilder()
          .setLabel(t.actions[idx])
          .setCustomId('raid:' + action + ':' + log.id)
          .setDisabled(n > 15 && idx !== 2)
          .setStyle(
            [
              ButtonStyle.Success,
              ButtonStyle.Danger,
              ButtonStyle.Secondary,
              ButtonStyle.Primary,
            ][idx],
          ),
      )
    }
    return { embeds: [embed], components: [row] }
  }
  private async notify(
    g: Guild,
    b: Boss,
    log: KillLog,
    n: number,
    t: Labels,
    cfg: GuildConfig,
  ) {
    const cat = await this.channels.bossCategory(g, this.client, b)
    const channel = await this.channels.findOrCreateTextChannel(
      g,
      this.client,
      b.bossName,
      cat,
    )
    const role =
      n <= 15 && b.mentionRoleId && b.mentionRoleId !== g.id
        ? g.roles.cache.get(b.mentionRoleId)
        : null
    const msg = await channel.send({
      ...(await this.card(b, log, n, t)),
      content: role ? '<@&' + role.id + '>' : undefined,
      allowedMentions: { parse: [], roles: role ? [role.id] : [] },
    })
    const text =
      b.displayName +
      ' · ' +
      (n === 0 ? t.open : t.soon) +
      ' ' +
      (n === 0 ? log.windowEnd : log.windowStart).toISOString() +
      ' ' +
      msg.url
    await this.db.transaction(async (em) => {
      await em.update(KillLog, log.id, {
        noticeStage: n,
        noticeIds: [channel.id + ':' + msg.id],
      })
      if (n <= 15 && cfg.telegramChatId)
        await em.query(
          'INSERT INTO telegram_queue(log_id,stage,chat,topic,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
          [log.id, n, cfg.telegramChatId, cfg.telegramThreadId, text],
        )
    })
    for (const old of await this.messages(g, log))
      await old.delete().catch(() => {})
    if (n > 15) return
    const subs = await this.db
      .getRepository(Subscription)
      .findBy({ guildId: g.id, bossName: b.bossName })
    await Promise.allSettled([
      ...subs.map(async (s) => {
        const member = await g.members.fetch(s.userId)
        if (channel.permissionsFor(member)?.has('ViewChannel'))
          await member.send({ content: text, allowedMentions: { parse: [] } })
      }),
    ])
  }
  @On('interactionCreate')
  async handle(@Context() [i]: ContextOf<'interactionCreate'>) {
    if (!(i.isButton() || i.isModalSubmit()) || !i.guild) return
    const match = /^raid:(Ally|Enemy|dm|join):(\d+)$/.exec(i.customId)
    if (!match) return
    const [, action, raw] = match,
      id = Number(raw),
      g = i.guild
    let t = labels(i.locale === 'ru')
    try {
      if (i.isModalSubmit() || action === 'dm' || action === 'join')
        await i.deferReply({ flags: 64 })
      const cfg = await this.guilds.findOrCreate(g.id, g.name)
      t = labels(cfg.language === 'ru')
      const boss = (await this.bosses.getGuildBossPool(g.id)).find(
        (b) => b.log?.id === id,
      )
      const log = boss?.log
      if (!boss || !log || stage(log) < 0) throw new Error()
      if (
        !(await this.kills.allowed(
          i,
          action === 'join' || action === 'dm' ? 1 : 2,
        ))
      )
        throw new Error()
      const user = { guildId: g.id, bossName: boss.bossName, userId: i.user.id }
      if (action === 'dm') {
        const repo = this.db.getRepository(Subscription)
        const exists = await repo.existsBy(user)
        if (exists) await repo.delete(user)
        else await repo.save(user)
        await i.editReply(exists ? t.off : t.sub)
        return
      }
      if (stage(log) > 15) throw new Error()
      if (action === 'join') {
        await this.db.transaction(async (em) => {
          const fresh = await em.findOneOrFail(KillLog, {
            where: { guildId: g.id, id },
            lock: { mode: 'pessimistic_write' },
          })
          if (stage(fresh) < 0 || stage(fresh) > 15) throw new Error()
          await em
            .createQueryBuilder()
            .insert()
            .into(Attendance)
            .values({ ...user, killLogId: id, userTag: i.user.tag })
            .orIgnore()
            .execute()
        })
        await i.editReply(t.saved)
        const card = await this.card(boss, log, stage(log), t)
        for (const m of await this.messages(g, log))
          await m.edit(card).catch(() => {})
        return
      }
      if (!(await this.commands.isCommandEnabled('tod', g.id)))
        throw new Error()
      if (i.isButton()) {
        const modal = new ModalBuilder()
          .setCustomId(i.customId)
          .setTitle(boss.displayName.slice(0, 45))
        const input = (key: string, label: string, max: number) =>
          new TextInputBuilder()
            .setCustomId(key)
            .setLabel(label)
            .setStyle(TextInputStyle.Short)
            .setMaxLength(max)
            .setRequired(true)
        modal.addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            input('minutes', t.minutes, 5).setValue('0'),
          ),
        )
        if (boss.trackDrop)
          modal.addComponents(
            new ActionRowBuilder<TextInputBuilder>().addComponents(
              input('drop', boss.dropLabel, 128),
            ),
          )
        await i.showModal(modal)
        return
      }
      const rawMinutes = i.fields.getTextInputValue('minutes'),
        offsetMinutes = Number(rawMinutes)
      const dropResult = boss.trackDrop
        ? i.fields.getTextInputValue('drop').trim()
        : ''
      if (
        !/^\d{1,5}$/.test(rawMinutes) ||
        offsetMinutes > 10080 ||
        (boss.trackDrop && !dropResult)
      )
        throw new Error()
      const todUtc = new Date(Date.now() - offsetMinutes * 60000),
        w = raidWindow(boss, todUtc)
      await this.kills.create(
        {
          guildId: g.id,
          guildName: g.name,
          bossName: boss.bossName,
          whoKilled: action,
          dropResult,
          respawnHours: boss.respawnHours,
          todUtc,
          ...w,
          offsetMinutes,
          reportedById: i.user.id,
          reportedByTag: i.user.tag,
        },
        id,
      )
      await i.editReply(t.saved)
      await this.close(g, log)
      await this.board(g, cfg, await this.bosses.getGuildBossPool(g.id), t)
    } catch {
      if (!i.replied)
        await (
          i.deferred
            ? i.editReply(t.closed)
            : i.reply({ content: t.closed, flags: 64 })
        ).catch(() => {})
    }
  }
  private async board(g: Guild, cfg: GuildConfig, pool: Boss[], t: Labels) {
    if (this.boards.has(g.id)) return
    this.boards.add(g.id)
    try {
      const now = Date.now(),
        groups: string[][] = [[], [], [], []]
      for (const b of pool.sort(
        (a, b) =>
          Number(a.log?.windowStart ?? 0) - Number(b.log?.windowStart ?? 0),
      )) {
        const l = b.log
        const group = !l
          ? 2
          : +l.windowStart <= now
            ? 0
            : +l.windowStart - now <= 86400000
              ? 1
              : 3
        groups[group].push(
          b.displayName +
            (group === 0 && b.location ? ' · ' + b.location : '') +
            (l ? ' ' + stamp(group === 0 ? l.windowEnd : l.windowStart) : ''),
        )
      }
      const description =
        groups
          .map((rows, i) =>
            rows.length ? '**' + t.board[i] + '**\n' + rows.join('\n') : '',
          )
          .filter(Boolean)
          .join('\n\n') ||
        (t.ru
          ? 'Нет активных боссов. Выберите игру в панели или добавьте босса через /custom-boss-add.'
          : 'No active bosses. Choose a game in the dashboard or use /custom-boss-add.')
      const hash = createHash('sha256').update(description).digest('hex')
      const channel =
        g.channels.cache.find(
          (c): c is TextChannel =>
            c.type === ChannelType.GuildText && c.name === 'boss-timers',
        ) ??
        (await g.channels.create({
          name: 'boss-timers',
          type: ChannelType.GuildText,
        }))
      const pages: string[] = []
      let page = ''
      for (const line of description.split('\n')) {
        if (page.length + line.length >= 4096) {
          pages.push(page)
          page = ''
        }
        page += (page ? '\n' : '') + line
      }
      pages.push(page)
      const ids = cfg.boardId?.split(',') ?? []
      if (
        this.hashes.get(g.id) === hash &&
        ids.length === pages.length &&
        ids.every((id) => channel.messages.cache.has(id))
      )
        return
      const saved: string[] = []
      for (const [index, content] of pages.entries()) {
        const payload = {
          embeds: [
            new EmbedBuilder()
              .setTitle('MMO RAID TRACKER')
              .setColor(0x95ed35)
              .setDescription(content),
          ],
        }
        let msg = ids[index]
          ? await channel.messages.fetch(ids[index]).catch((e) => {
              if (e.code !== 10008) throw e
              return null
            })
          : null
        if (!msg) msg = await channel.send(payload)
        else if (msg.embeds[0]?.description !== content) await msg.edit(payload)
        saved.push(msg.id)
        if (!index && !msg.pinned)
          await msg.pin().catch(() => this.logger.warn('Cannot pin board'))
      }
      for (const id of ids.slice(saved.length))
        await channel.messages.delete(id).catch(() => {})
      if (saved.join(',') !== cfg.boardId)
        await this.guilds.update(g.id, { boardId: saved.join(',') })
      this.hashes.set(g.id, hash)
    } finally {
      this.boards.delete(g.id)
    }
  }
}
