import { version } from '../../common/version'
import { EmbedBuilder } from 'discord.js'
import { Translations } from '../../i18n/i18n.service'

export function buildWelcomeEmbed(t: Translations): EmbedBuilder[] {
  const welcome = new EmbedBuilder()
    .setColor(0xbf66e3)
    .setTitle(t.welcomeTitle)
    .setDescription(t.welcomeDescription)
    .setFooter({ text: 'MMO Raid Tracker v' + version })

  const quickStart = new EmbedBuilder()
    .setColor(0x3498db)
    .setTitle(t.quickStartTitle)
    .setDescription(t.quickStartDescription)

  const commands = new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle(t.commandsTitle)
    .addFields(
      { name: t.commandsTodName, value: t.commandsTodValue },
      { name: t.signupName, value: t.signupValue },
      { name: t.undoName, value: t.undoValue },
    )

  const admin = new EmbedBuilder()
    .setColor(0xe67e22)
    .setTitle(t.adminTitle)
    .addFields(
      { name: t.adminSettingsName, value: t.adminSettingsValue },
      { name: t.adminCustomName, value: t.adminCustomValue },
      { name: t.adminAuditName, value: t.adminAuditValue },
    )

  const notifications = new EmbedBuilder()
    .setColor(0x9b59b6)
    .setTitle(t.notificationsTitle)
    .setDescription(t.notificationsDescription)

  const channels = new EmbedBuilder()
    .setColor(0x607d8b)
    .setTitle(t.channelsTitle)
    .setDescription(t.channelsDescription)

  const info = new EmbedBuilder()
    .setColor(0x00ff00)
    .setTitle(t.botConfigTitle)
    .setDescription(t.botConfigDescription)

  return [welcome, quickStart, commands, admin, notifications, channels, info]
}

export function buildTodEmbed(
  t: Translations,
  params: {
    bossName: string
    whoKill: string
    reporterMention: string
    utcTod: string
    offsetMinutes: number
    respawnHours: number
    utcWindowStart: string
    localTodTimestamp: number
    localStartTimestamp: number
    localEndTimestamp: number
    drop: string
    dropLabel?: string
  },
): EmbedBuilder {
  const isAlly = params.whoKill === 'Ally'

  return new EmbedBuilder()
    .setTitle(
      t.todEmbedTitle(params.bossName.toUpperCase(), params.whoKill, isAlly),
    )
    .setDescription(t.todEmbedReportedBy(params.reporterMention))
    .setColor(isAlly ? 0x00ff00 : 0xff0000)
    .addFields(
      { name: t.todFieldUtcTod, value: params.utcTod, inline: true },
      {
        name: t.todFieldOffset,
        value: t.todFieldOffsetValue(params.offsetMinutes),
        inline: true,
      },
      {
        name: t.todFieldLocalTod,
        value: `<t:${params.localTodTimestamp}:F>`,
        inline: false,
      },
      {
        name: t.todFieldSpawnTime,
        value: t.todFieldSpawnTimeValue(params.respawnHours),
        inline: false,
      },
      {
        name: t.todFieldUtcWindowStart,
        value: params.utcWindowStart,
        inline: false,
      },
      {
        name: t.todFieldLocalWindowStart,
        value: `<t:${params.localStartTimestamp}:F>`,
        inline: false,
      },
      {
        name: t.todFieldLocalWindowEnd,
        value: `<t:${params.localEndTimestamp}:F>`,
        inline: false,
      },
      ...(params.drop
        ? [
            {
              name: params.dropLabel ?? 'Drop',
              value: params.drop,
              inline: false,
            },
          ]
        : []),
    )
}

export function buildSettingsSetupLogEmbed(
  t: Translations,
  params: {
    userTag: string
    userId: string
    bossName: string
    oldRespawn: string
    newRespawn: number
    oldWindow: string
    newWindow: number
  },
): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(t.setupLogTitle)
    .setColor(0x3498db)
    .addFields(
      {
        name: t.setupLogUser,
        value: `${params.userTag} (ID: ${params.userId})`,
        inline: false,
      },
      { name: t.setupLogBoss, value: params.bossName, inline: false },
      {
        name: t.setupLogRespawn,
        value: `${params.oldRespawn} → ${params.newRespawn} ${t.hours}`,
        inline: true,
      },
      {
        name: t.setupLogWindow,
        value: `${params.oldWindow} → ${params.newWindow} ${t.hours}`,
        inline: true,
      },
      {
        name: t.setupLogTime,
        value: `<t:${Math.floor(Date.now() / 1000)}:F>`,
        inline: false,
      },
    )
}

import { Profile, publicImage } from '../../common/profile'
export function applyProfile(
  embed: EmbedBuilder,
  b: Profile & { bossName: string },
  ru: boolean,
  guildId: string,
) {
  embed.setColor(parseInt((b.embedColor || '#9b59b6').slice(1), 16))
  if (b.location?.trim())
    embed.addFields({ name: ru ? 'Локация' : 'Location', value: b.location })
  if (b.notes?.trim())
    embed.addFields({ name: ru ? 'Тактика' : 'Tactics', value: b.notes })
  const url = publicImage(b, guildId)
  if (url && url.length <= 2048) {
    try {
      if (b.imageDisplayMode === 'banner') embed.setImage(url)
      else embed.setThumbnail(url)
    } catch {}
  }
  return embed
}
