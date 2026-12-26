import { formatHours } from './hours'
export const en = {
  // ─── Common ──────────────────────────────────────────
  adminOnly: '❌ This command is available to administrators only.',
  error: '❌ An error occurred while processing the command.',
  hours: 'hours',
  minutes: 'min',

  // ─── /tod ────────────────────────────────────────────
  todProcessed: (boss: string) => `Kill recorded for ${boss}.`,
  todEmbedTitle: (boss: string, who: string, isAlly: boolean) =>
    `${boss} Killed by ${who} ${isAlly ? '✅' : '❌'}`,
  todEmbedReportedBy: (mention: string) => `Reported by ${mention}`,
  todFieldUtcTod: 'UTC TOD (incl. offset):',
  todFieldOffset: 'TOD offset:',
  todFieldOffsetValue: (min: number) => `⏱ -${min} min`,
  todFieldLocalTod: 'Local TOD:',
  todFieldSpawnTime: 'Spawn time:',
  todFieldSpawnTimeValue: (h: number) => `${formatHours(h)} hours`,
  todFieldUtcWindowStart: 'UTC Window start at:',
  todFieldLocalWindowStart: 'Local Window start at:',
  todFieldLocalWindowEnd: 'Local Window end at:',
  todFieldDrop: 'Drop',

  // ─── /setup ──────────────────────────────────────────
  setupSuccess: (boss: string, respawn: number, window: number) =>
    `✅ Settings for boss **${boss}** updated:\n• Respawn: ${formatHours(respawn)} hours\n• Spawn window: ${formatHours(window)} hours`,
  setupSaveError: '❌ Error saving settings',
  setupLogTitle: '⚙️ Boss settings changed',
  setupLogUser: '👤 User',
  setupLogBoss: '🎯 Boss',
  setupLogRespawn: '⏰ Respawn',
  setupLogWindow: '⏰ Spawn window',
  setupLogTime: '📅 Changed at',
  setupLogDefault: 'default',

  // ─── /settings ───────────────────────────────────────
  settingsNone: 'No active bosses. Use /custom-boss-add to add one.',
  settingsRaidTitle: '📊 Raid Boss Settings',
  settingsCustomTitle: '🎮 Custom Boss Settings',
  defaultRaid: '📊 Raid Bosses',
  defaultEmpty:
    'This preset has no built-in bosses. Use /settings to view custom bosses.',
  settingsEpicTitle: '📊 Epic Boss Settings',
  settingsNoblessTitle: '⚔️ Nobless Boss Settings',
  settingsInfoTitle: '💡 Info',
  settingsInfoText:
    'Use `/setup` to change settings.\nFor bosses without custom settings, default values are used (see `/default`).',
  settingsFormat: (boss: string, respawn: number, window: number) =>
    `• **${boss}**: ${formatHours(respawn)}h respawn / ${formatHours(window)}h window`,

  // ─── /default ────────────────────────────────────────
  defaultTitle: '⚙️ Default Respawn Values',
  defaultDescription:
    'These values are used if no custom settings are set for the server.',
  defaultEpic: '📊 Epic Bosses',
  defaultNobless: '⚔️ Nobless Bosses',
  defaultInfo: '💡 Info',
  defaultInfoText: 'Use `/setup` to change these values on your server.',
  defaultFormat: (boss: string, respawn: number, window: number) =>
    `• **${boss}**: ${formatHours(respawn)}h respawn / ${formatHours(window)}h window`,

  // ─── /custom-boss-* ──────────────────────────────────
  customBossInvalidName:
    '❌ Invalid boss name. Use Latin letters, digits and hyphens.',
  customBossExists: (slug: string) =>
    `❌ Boss **${slug}** already exists. Use \`/custom-boss-edit\` to modify.`,
  customBossAdded: (
    display: string,
    slug: string,
    respawn: number,
    window: number,
  ) =>
    `✅ Custom boss **${display}** (\`${slug}\`) added!\n• Respawn: ${formatHours(respawn)}h\n• Window: ${formatHours(window)}h\n\nUse \`/tod\` to record kills.`,
  customBossAddError: '❌ Error adding boss.',
  customBossNotFound: (name: string) => `❌ Boss **${name}** not found.`,
  customBossNothingChanged:
    '⚠️ Nothing changed — specify at least one parameter.',
  customBossUpdated: (name: string) => `✅ Boss **${name}** updated!`,
  customBossEditError: '❌ Error updating.',
  customBossDeleted: (display: string, slug: string) =>
    `✅ Boss **${display}** (\`${slug}\`) deleted.`,
  customBossDeleteError: '❌ Error deleting.',
  customBossListEmpty:
    '📝 No custom bosses on this server. Use `/custom-boss-add`.',
  customBossListTitle: '🎮 Custom Bosses',
  customBossListTotal: (n: number) => `Total: ${n}`,
  customBossListFormat: (
    display: string,
    slug: string,
    respawn: number,
    window: number,
  ) =>
    `• **${display}** (\`${slug}\`): ${formatHours(respawn)}h respawn / ${formatHours(window)}h window`,
  bossListFooter: 'Auto-updated every 5 min • Use /tod to report kills',
  bossListEmpty: '```\nNo bosses tracked.\nUse /tod to report a kill.\n```',
  bossListInWindow: '🟡 IN WINDOW — Go hunt!',
  bossListDead: '🔴 Waiting for the spawn window',
  bossListAlive: '⚪ Window closed',

  // ─── /audit ──────────────────────────────────────────
  auditEmpty: '📝 No audit records.',
  auditTitle: '📋 Settings change audit',
  auditFooter: (n: number) => `Last ${n} records`,

  // ─── /language ───────────────────────────────────────
  languageChanged: (lang: string) =>
    `✅ Language changed to **${lang === 'ru' ? 'Русский' : 'English'}**.`,
  languageCurrent: (lang: string) =>
    `Current language: **${lang === 'ru' ? 'Русский' : 'English'}** (\`${lang}\`).`,

  // ─── Spawn notifications ─────────────────────────────
  spawnNotifOpenTitle: (boss: string) => `🔴 ${boss} — SPAWN WINDOW OPEN!`,
  spawnNotifOpenDesc: (boss: string) =>
    `Spawn window for **${boss}** is open right now!`,
  spawnNotif15Title: (boss: string) => `🟡 ${boss} — Spawn in ~15 min`,
  spawnNotif15Desc: (boss: string, min: number) =>
    `Spawn window for **${boss}** opens in ~${min} min.`,
  spawnNotif60Title: (boss: string) => `🟢 ${boss} — Spawn in ~1 hour`,
  spawnNotif60Desc: (boss: string, min: number) =>
    `Spawn window for **${boss}** opens in ~${min} min.`,
  spawnNotifWindowStart: 'Window start',
  spawnNotifWindowEnd: 'Window end',

  // ─── Welcome embeds ──────────────────────────────────
  welcomeTitle: '👋 Thanks for adding MMO Raid Tracker!',
  welcomeDescription:
    'I will help your clan track MMORPG raid boss respawns.\n\n' +
    'The bot automatically creates channels for each boss, calculates spawn windows, ' +
    'sends notifications before respawn, and keeps a log of all kills.\n\n' +
    '**⬇️ Below is a step-by-step guide to get started.**',

  quickStartTitle: '🚀 Getting Started (for administrators)',
  quickStartDescription:
    'Choose your game in Overview. Check preset timers with /default and current settings with /settings. Use /setup for intervals or open Schedule for UTC dates, weekdays and Discord roles.',
  commandsTitle: '📖 Raids and reports',
  commandsTodName: '⚔️ /tod for all bosses',
  commandsTodValue:
    'Choose the boss and the side that killed it. Enter drop when loot tracking is on. Minutes since the kill are optional. See #boss-timers for upcoming windows.',
  signupName: 'Join with /signup',
  signupValue:
    'Pick a raid role, Leave to withdraw, or DM on / DM off for personal reminders. Check in on the boss card to earn 1 DKP. Signing up alone awards no points.',
  undoName: 'Corrections with /undo',
  undoValue:
    'Raid leaders and administrators can undo the latest report or set minutes to correct the kill time. Review existing Discord events separately.',
  raidDenied:
    'You need the appropriate raid role or administrator permissions.',
  adminTitle: '🔧 Server management',
  adminSettingsName: 'Settings management',
  adminSettingsValue:
    '`/language` — change bot language on this server RU or EN\n' +
    '`/setup` — change respawn/window for an active boss on this server\n' +
    '`/settings` — view all active boss timers\n' +
    '`/default` — view default respawn values',
  adminCustomName: 'Custom bosses',
  adminCustomValue:
    '`/custom-boss-add` — add a new boss\n' +
    '`/custom-boss-edit` — edit existing (with autocomplete)\n' +
    '`/custom-boss-delete` — delete a custom boss\n' +
    '`/custom-boss-list` — list all custom bosses on the server',
  adminAuditName: 'Audit',
  adminAuditValue:
    '`/audit` — view last 15 settings changes: who, when, and what was changed',

  notificationsTitle: '🔔 Automatic notifications',
  notificationsDescription:
    'Look for a boss card about one hour before the window, with reminders 15 minutes before and at opening. For future windows /tod also attempts to create or update a Discord event if permitted. Web and button reports update timers without creating events.',
  channelsTitle: '📁 Automatic channel structure',
  channelsDescription:
    'The bot creates a boss channel on first use. Check #boss-timers for the shared dashboard.',
  botConfigTitle: '🔒 About this channel',
  botConfigDescription:
    'Channel **#bot-config** is visible only to server administrators.\n\n' +
    'If you want to give access to other users:\n' +
    '1. Click on channel settings (⚙️)\n' +
    '2. Go to "Permissions"\n' +
    '3. Add the desired roles or users\n' +
    '4. Grant them "View Channel" permission\n\n' +
    "*You can delete this channel after setup — it won't affect the bot.*",
}
