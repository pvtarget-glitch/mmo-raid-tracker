import { BadRequestException, ServiceUnavailableException } from '@nestjs/common'
import { PermissionFlagsBits } from 'discord.js'

const discord = 'https://discord.com/api/v10'
async function json(url: string, init: RequestInit, service: string) {
  try {
    const response = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) })
    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 401 || response.status === 403 || response.status === 400)
        throw new BadRequestException(service + ' credentials or permissions rejected')
      throw new ServiceUnavailableException(service + ' verification unavailable')
    }
    const reader = response.body?.getReader()
    if (!reader) throw new Error()
    const chunks: Uint8Array[] = []
    let size = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.length
        if (size > 128 * 1024) { await reader.cancel(); throw new Error() }
        chunks.push(value)
      }
    } finally { reader.releaseLock() }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (e) {
    if (e instanceof BadRequestException || e instanceof ServiceUnavailableException) throw e
    throw new ServiceUnavailableException(service + ' verification unavailable')
  }
}
export async function verifyBot(token: string) {
  const options = { headers: { Authorization: 'Bot ' + token } }
  const [user, app] = await Promise.all([
    json(discord + '/users/@me', options, 'Discord'),
    json(discord + '/oauth2/applications/@me', options, 'Discord'),
  ])
  if (user?.bot !== true || !/^\d{16,20}$/.test(user.id) || !/^\d{16,20}$/.test(app?.id) ||
      typeof user.username !== 'string' || (app.flags !== undefined && !Number.isSafeInteger(app.flags)))
    throw new BadRequestException('Discord bot verification failed')
  const intents = {
    members: !!((app.flags ?? 0) & ((1 << 14) | (1 << 15))),
    messages: !!((app.flags ?? 0) & ((1 << 18) | (1 << 19))),
  }
  // ManageRoles is needed for restricted raid channels/workflow overwrites, not for granting Administrator.
  const permissions = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages |
    PermissionFlagsBits.EmbedLinks | PermissionFlagsBits.ReadMessageHistory | PermissionFlagsBits.AttachFiles |
    PermissionFlagsBits.ManageChannels | PermissionFlagsBits.ManageRoles | PermissionFlagsBits.ManageMessages |
    PermissionFlagsBits.ManageEvents | PermissionFlagsBits.CreateEvents | PermissionFlagsBits.Connect |
    PermissionFlagsBits.Speak | PermissionFlagsBits.MentionEveryone | (PermissionFlagsBits.PinMessages ?? 0n)
  const inviteUrl = 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: app.id, scope: 'bot applications.commands', permissions: String(permissions), integration_type: '0',
  })
  return {
    clientId: app.id, name: user.username.slice(0, 100),
    avatar: typeof user.avatar === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(user.avatar)
      ? 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.png' : null,
    intents, inviteUrl,
  }
}
export async function verifyClient(clientId: string, clientSecret: string) {
  const result = await json(discord + '/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'applications.commands.update' }),
  }, 'Discord OAuth2')
  if (typeof result?.access_token !== 'string' || !result.access_token)
    throw new BadRequestException('Discord OAuth2 credentials rejected')
  // Only authenticate the application; do not use or retain the issued access token.
}
export async function verifyTelegram(token: string, chatId: string, sendTest = false) {
  const root = 'https://api.telegram.org/bot' + token
  const result = await json(root + '/getMe', {}, 'Telegram')
  if (result?.ok !== true || result.result?.is_bot !== true) throw new BadRequestException('Telegram bot verification failed')
  if (sendTest) {
    const test = await json(root + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: 'MMO Raid Tracker: setup connection test.' }),
    }, 'Telegram')
    if (test?.ok !== true) throw new BadRequestException('Telegram test message failed')
  } else {
    // Verify read access to the configured destination without sending a message.
    const chat = await json(root + '/getChat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId }),
    }, 'Telegram')
    if (chat?.ok !== true) throw new BadRequestException('Telegram chat verification failed')
  }
  return { name: String(result.result.username || '').slice(0, 100) }
}
