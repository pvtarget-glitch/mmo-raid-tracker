import { StringOption } from 'necord'

export class CustomBossDeleteDto {
  @StringOption({
    name: 'name',
    description: 'Boss name (slug) to delete',
    required: true,
    autocomplete: true,
  })
  name: string
}
