import { Injectable, UseGuards } from '@nestjs/common'
import { Context, Options, SlashCommand, SlashCommandContext } from 'necord'
import { PermissionFlagsBits } from 'discord.js'
import { StringOption } from 'necord'

import { GuildService } from '../../guild/guild.service'
import { I18nService, Lang } from '../../i18n/i18n.service'
import { CommandEnabledGuard } from '../guards/command-enabled.guard'

class LanguageDto {
  @StringOption({
    name: 'lang',
    description: 'Language / Язык',
    required: true,
    choices: [
      { name: 'English', value: 'en' },
      { name: 'Русский', value: 'ru' },
    ],
  })
  lang: string
}

@Injectable()
@UseGuards(CommandEnabledGuard)
export class LanguageCommand {
  constructor(
    private readonly guildService: GuildService,
    private readonly i18n: I18nService,
  ) {}

  @SlashCommand({
    name: 'language',
    description: 'Change bot language / Сменить язык бота',
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  async handle(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: LanguageDto,
  ) {
    const guild = interaction.guild!
    const lang = options.lang as Lang

    await this.guildService.findOrCreate(guild.id, guild.name)
    await this.guildService.setLanguage(guild.id, lang)

    const t = this.i18n.t(lang)
    await interaction.reply({ content: t.languageChanged(lang), flags: 64 })
  }
}
