import { Injectable } from '@nestjs/common'
import { AutocompleteInteraction } from 'discord.js'
import { AutocompleteInterceptor } from 'necord'
import { CustomBossService } from '../../custom-boss/custom-boss.service'

@Injectable()
export class CustomBossAutocomplete extends AutocompleteInterceptor {
  constructor(private readonly customBossService: CustomBossService) {
    super()
  }

  async transformOptions(interaction: AutocompleteInteraction) {
    const focused = interaction.options.getFocused(true)

    if (focused.name !== 'name' && focused.name !== 'boss-name') return

    const guildId = interaction.guild?.id
    if (!guildId) {
      await interaction.respond([]).catch(() => {})
      return
    }

    try {
      const names = await this.customBossService.getNamesForAutocomplete(
        guildId,
        focused.value as string,
      )
      await interaction.respond(names.map((n) => ({ name: n, value: n })))
    } catch (err) {
      // Interaction истёк — тихо игнорируем
      if (err instanceof Error && 'code' in err && err.code === 10062) return
      throw err
    }
  }
}
