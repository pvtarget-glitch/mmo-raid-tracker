import { formatHours } from './hours'
import { en } from './en'

export const ru: typeof en = {
  // ─── Common ──────────────────────────────────────────
  adminOnly: '❌ Эта команда доступна только администраторам.',
  error: '❌ Ошибка при обработке команды.',
  hours: 'часов',
  minutes: 'мин',

  // ─── /tod ────────────────────────────────────────────
  todProcessed: (boss) => `Убийство ${boss} записано.`,
  todEmbedTitle: (boss, who, isAlly) =>
    `${boss} Убит: ${who === 'Ally' ? 'союзники' : who === 'Enemy' ? 'противники' : 'неизвестно'} ${isAlly ? '✅' : '❌'}`,
  todEmbedReportedBy: (mention) => `Отметил: ${mention}`,
  todFieldUtcTod: 'UTC TOD (с учётом offset):',
  todFieldOffset: 'Погрешность TOD:',
  todFieldOffsetValue: (min) => `⏱ -${min} мин`,
  todFieldLocalTod: 'Локальный TOD:',
  todFieldSpawnTime: 'Время респауна:',
  todFieldSpawnTimeValue: (h) => `${formatHours(h)} часов`,
  todFieldUtcWindowStart: 'UTC начало окна:',
  todFieldLocalWindowStart: 'Локальное начало окна:',
  todFieldLocalWindowEnd: 'Локальный конец окна:',
  todFieldDrop: 'Дроп',

  // ─── /setup ──────────────────────────────────────────
  setupSuccess: (boss, respawn, window) =>
    `✅ Настройки для босса **${boss}** обновлены:\n• Респаун: ${formatHours(respawn)} часов\n• Окно спавна: ${formatHours(window)} часов`,
  setupSaveError: '❌ Ошибка при сохранении настроек',
  setupLogTitle: '⚙️ Изменение настроек босса',
  setupLogUser: '👤 Пользователь',
  setupLogBoss: '🎯 Босс',
  setupLogRespawn: '⏰ Респаун',
  setupLogWindow: '⏰ Окно спавна',
  setupLogTime: '📅 Время изменения',
  setupLogDefault: 'по умолчанию',

  // ─── /settings ───────────────────────────────────────
  settingsNone: 'Нет активных боссов. Добавьте босса через /custom-boss-add.',
  settingsRaidTitle: '📊 Настройки рейд-боссов',
  settingsCustomTitle: '🎮 Пользовательские боссы',
  defaultRaid: '📊 Рейд-боссы',
  defaultEmpty:
    'У этого пресета нет встроенных боссов. Используйте /settings для просмотра своих боссов.',
  settingsEpicTitle: '📊 Настройки Epic Боссов',
  settingsNoblessTitle: '⚔️ Настройки Nobless Боссов',
  settingsInfoTitle: '💡 Информация',
  settingsInfoText:
    'Используйте `/setup` для изменения настроек.\nДля боссов без кастомных настроек используются значения по умолчанию (см. `/default`).',
  settingsFormat: (boss, respawn, window) =>
    `• **${boss}**: ${formatHours(respawn)}ч респаун / ${formatHours(window)}ч окно`,

  // ─── /default ────────────────────────────────────────
  defaultTitle: '⚙️ Таймеры по умолчанию',
  defaultDescription:
    'Эти значения используются, если для сервера не заданы кастомные настройки.',
  defaultEpic: '📊 Epic Боссы',
  defaultNobless: '⚔️ Nobless Боссы',
  defaultInfo: '💡 Информация',
  defaultInfoText:
    'Используйте `/setup` для изменения этих значений на вашем сервере.',
  defaultFormat: (boss, respawn, window) =>
    `• **${boss}**: ${formatHours(respawn)}ч респаун / ${formatHours(window)}ч окно`,

  // ─── /custom-boss-* ──────────────────────────────────
  customBossInvalidName:
    '❌ Некорректное имя босса. Используйте латинские буквы, цифры и дефисы.',
  customBossExists: (slug) =>
    `❌ Босс **${slug}** уже существует. Используйте \`/custom-boss-edit\` для изменения.`,
  customBossAdded: (display, slug, respawn, window) =>
    `✅ Кастомный босс **${display}** (\`${slug}\`) добавлен!\n• Респаун: ${formatHours(respawn)}ч\n• Окно: ${formatHours(window)}ч\n\nИспользуйте \`/tod\` для записи убийства.`,
  customBossAddError: '❌ Ошибка при добавлении босса.',
  customBossNotFound: (name) => `❌ Босс **${name}** не найден.`,
  customBossNothingChanged:
    '⚠️ Ничего не изменено — укажите хотя бы один параметр.',
  customBossUpdated: (name) => `✅ Босс **${name}** обновлён!`,
  customBossEditError: '❌ Ошибка при обновлении.',
  customBossDeleted: (display, slug) =>
    `✅ Босс **${display}** (\`${slug}\`) удалён.`,
  customBossDeleteError: '❌ Ошибка при удалении.',
  customBossListEmpty:
    '📝 На этом сервере нет кастомных боссов. Используйте `/custom-boss-add`.',
  customBossListTitle: '🎮 Кастомные боссы',
  customBossListTotal: (n) => `Всего: ${n}`,
  customBossListFormat: (display, slug, respawn, window) =>
    `• **${display}** (\`${slug}\`): ${formatHours(respawn)}ч респаун / ${formatHours(window)}ч окно`,
  bossListFooter: 'Обновляется каждые 5 мин • /tod для записи убийства',
  bossListEmpty: '```\nНет отслеживаемых боссов.\nИспользуйте /tod.\n```',
  bossListInWindow: '🟡 В ОКНЕ — Идём на охоту!',
  bossListDead: '🔴 Ждём открытия окна',
  bossListAlive: '⚪ Окно закрылось',

  // ─── /audit ──────────────────────────────────────────
  auditEmpty: '📝 Нет записей аудита.',
  auditTitle: '📋 Аудит изменений настроек',
  auditFooter: (n) => `Последние ${n} записей`,

  // ─── /language ───────────────────────────────────────
  languageChanged: (lang) =>
    `✅ Язык изменён на **${lang === 'ru' ? 'Русский' : 'English'}**.`,
  languageCurrent: (lang) =>
    `Текущий язык: **${lang === 'ru' ? 'Русский' : 'English'}** (\`${lang}\`).`,

  // ─── Spawn notifications ─────────────────────────────
  spawnNotifOpenTitle: (boss) => `🔴 ${boss} — ОКНО СПАВНА ОТКРЫЛОСЬ!`,
  spawnNotifOpenDesc: (boss) => `Окно спавна **${boss}** открыто прямо сейчас!`,
  spawnNotif15Title: (boss) => `🟡 ${boss} — Спавн через ~15 мин`,
  spawnNotif15Desc: (boss, min) =>
    `Окно спавна **${boss}** откроется через ~${min} мин.`,
  spawnNotif60Title: (boss) => `🟢 ${boss} — Спавн через ~1 час`,
  spawnNotif60Desc: (boss, min) =>
    `Окно спавна **${boss}** откроется через ~${min} мин.`,
  spawnNotifWindowStart: 'Начало окна',
  spawnNotifWindowEnd: 'Конец окна',

  // ─── Welcome embeds ──────────────────────────────────
  welcomeTitle: '👋 Спасибо за добавление MMO Raid Tracker!',
  welcomeDescription:
    'Я помогу вашему клану отслеживать респауны рейд-боссов MMORPG.\n\n' +
    'Бот автоматически создаёт каналы для каждого босса, считает окна спавна, ' +
    'отправляет уведомления перед респауном и ведёт лог всех убийств.\n\n' +
    '**⬇️ Ниже — пошаговая инструкция, чтобы начать работу.**',

  quickStartTitle: '🚀 Первые шаги (для администратора)',
  quickStartDescription:
    'В разделе «Обзор» выберите игру. Команда /default показывает исходные таймеры, а /settings — текущие. Задайте интервал через /setup или откройте «Расписание» для фиксированных дат, дней недели и ролей. Время расписания задаётся в UTC.',
  commandsTitle: '📖 Рейды и отчёты',
  commandsTodName: '⚔️ /tod для всех боссов',
  commandsTodValue:
    'Укажите босса и сторону, которая его убила. Заполните drop, если включён учёт добычи. Можно указать число минут с момента убийства. Ближайшие окна видны в #boss-timers.',
  signupName: 'Команда /signup и участие',
  signupValue:
    'Выберите роль для записи на рейд, Leave для выхода или DM on / DM off для личных уведомлений. Для получения 1 DKP отметьтесь на карточке босса. Запись в состав сама по себе баллов не даёт.',
  undoName: 'Исправление через /undo',
  undoValue:
    'Лидер рейда или администратор может отменить последний отчёт. Чтобы исправить время, укажите minutes. Уже опубликованное событие Discord проверьте отдельно.',
  raidDenied:
    'Для этого действия нужна назначенная роль рейда или права администратора.',
  adminTitle: '🔧 Управление сервером',
  adminSettingsName: 'Управление настройками',
  adminSettingsValue:
    '`/language` — изменить язык бота для этого сервера RU или EN\n' +
    '`/setup` — изменить респаун/окно босса для этого сервера\n' +
    '`/settings` — посмотреть таймеры всех боссов\n' +
    '`/default` — посмотреть исходные таймеры пресета',
  adminCustomName: 'Кастомные боссы',
  adminCustomValue:
    '`/custom-boss-add` — добавить нового босса\n' +
    '`/custom-boss-edit` — изменить существующего (с автодополнением имени)\n' +
    '`/custom-boss-delete` — удалить кастомного босса\n' +
    '`/custom-boss-list` — список всех кастомных боссов сервера',
  adminAuditName: 'Аудит',
  adminAuditValue:
    '`/audit` — просмотр последних 15 изменений настроек: кто, когда и что менял',

  notificationsTitle: '🔔 Автоматические уведомления',
  notificationsDescription:
    'В канале босса появится карточка примерно за час до окна. За 15 минут и при открытии окна бот отправит напоминания. Для будущего окна команда /tod также пытается создать или обновить событие Discord, если у бота есть права. Веб-отчёты и кнопки обновляют таймер без создания события.',
  channelsTitle: '📁 Автоматическая структура каналов',
  channelsDescription:
    'Бот создаёт канал босса при первом использовании. Общее табло находится в #boss-timers.',
  botConfigTitle: '🔒 Об этом канале',
  botConfigDescription:
    'Канал **#bot-config** виден только администраторам сервера.\n\n' +
    'Если вы хотите дать доступ другим пользователям:\n' +
    '1. Нажмите на настройки канала (⚙️)\n' +
    '2. Перейдите в «Разрешения»\n' +
    '3. Добавьте нужные роли или пользователей\n' +
    '4. Дайте им право «Просматривать канал»\n\n' +
    '*Вы можете удалить этот канал после настройки — это не повлияет на работу бота.*',
}
