import { StringOption, NumberOption } from 'necord'

export class TodOptionsDto {
  @StringOption({
    name: 'boss-name',
    description: 'Choose boss name',
    required: true,
    autocomplete: true,
  })
  bossName: string

  @StringOption({
    name: 'who-killed',
    description: 'Choose who killed',
    required: true,
    choices: [
      { name: 'ally', value: 'Ally' },
      { name: 'enemy', value: 'Enemy' },
    ],
  })
  whoKilled: string

  @StringOption({
    name: 'drop',
    description: 'Loot result',
    required: false,
    max_length: 128,
  })
  drop?: string

  @NumberOption({
    name: 'additional-timer',
    description: 'Minutes since the kill (default 0)',
    required: false,
    min_value: 0,
    max_value: 10080,
  })
  additionalTimer?: number
}
