import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsBoolean,
  IsNumber,
  IsIn,
  Matches,
  Length,
  Min,
  Max,
  ArrayMaxSize,
  ValidateIf,
} from 'class-validator'
import { presets } from '../common/game-presets'
const Optional = () => ValidateIf((_, v) => v !== undefined)
const id = /^[1-9]\d{15,19}$/
class Loot {
  @ValidateIf((_, v) => v != null) @Length(1, 1900) imageUrl?: string | null
  @Optional() @IsIn(['thumbnail', 'banner']) imageDisplayMode?:
    'thumbnail' | 'banner'
  @Optional() @Matches(/^#[a-fA-F0-9]{6}$/) embedColor?: string
  @ValidateIf((_, v) => v != null) @Length(0, 200) location?: string | null
  @ValidateIf((_, v) => v != null) @Length(0, 900) notes?: string | null
  @ValidateIf((_, v) => v != null) @Matches(id) mentionRoleId?: string | null
  @Optional() @IsBoolean() trackDrop?: boolean
  @Optional() @Length(1, 45) @Matches(/\S/) dropLabel?: string
}
export class UpsertBossSettingsDto extends Loot {
  @Matches(/^[a-z0-9][a-z0-9_-]{0,63}$/) bossName: string
  @IsNumber() @Min(0) @Max(8760) respawnHours: number
  @IsNumber() @Min(0.01) @Max(8760) spawnWindowHours: number
}
export class CreateCustomBossDto extends Loot {
  @Matches(/^[a-z0-9][a-z0-9_-]{0,63}$/) bossName: string
  @Length(1, 128) @Matches(/\S/) displayName: string
  @IsNumber() @Min(0) @Max(8760) respawnHours: number
  @Optional() @IsNumber() @Min(0.01) @Max(8760) spawnWindowHours?: number
}
export class UpdateCustomBossDto extends Loot {
  @Optional() @Length(1, 128) @Matches(/\S/) displayName?: string
  @Optional() @IsNumber() @Min(0) @Max(8760) respawnHours?: number
  @Optional() @IsNumber() @Min(0.01) @Max(8760) spawnWindowHours?: number
}
export class SendNotificationDto {
  @Length(1, 256) title: string
  @Length(1, 4096) message: string
  @Optional()
  @IsIn(['info', 'warning', 'maintenance', 'update', 'success', 'error'])
  type?: string
  @Optional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @Matches(id, { each: true })
  guildIds?: string[]
  @Optional()
  @IsArray()
  @ArrayMaxSize(80)
  @Matches(id, { each: true })
  userIds?: string[]
}
export class ToggleCommandDto {
  @IsBoolean() enabled: boolean
  @ValidateIf((_, v) => v != null) @Matches(id) guildId?: string
}
export class SetLanguageDto {
  @IsIn(['ru', 'en']) language: 'ru' | 'en'
}
export class PresetDto {
  @IsIn(Object.keys(presets)) gamePreset: keyof typeof presets
}
export class GuildTelegramDto {
  @ValidateIf((_, v) => v !== null)
  @Matches(/^-?[1-9]\d{0,18}$/)
  telegramChatId: string | null
  @ValidateIf((_, v) => v != null)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  telegramThreadId?: number | null
}
