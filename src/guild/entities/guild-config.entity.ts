import type { GamePreset } from '../../common/game-presets'
import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('guild_configs')
export class GuildConfig {
  @PrimaryColumn({ name: 'guild_id', type: 'varchar', length: 32 })
  guildId: string

  @Column({ name: 'guild_name', type: 'varchar', length: 128 })
  guildName: string

  @Column({
    name: 'admin_channel_id',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  adminChannelId: string | null

  @Column({
    name: 'voice_channel_id',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  voiceChannelId: string | null

  @Column({ name: 'category_id', type: 'varchar', length: 32, nullable: true })
  categoryId: string | null

  @Column({ name: 'language', type: 'varchar', length: 5, default: 'en' })
  language: string

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date

  @Column({ name: 'game_preset', type: 'varchar', default: 'lineage2' })
  gamePreset: GamePreset
  @Column({ name: 'telegram_chat_id', type: 'varchar', nullable: true })
  telegramChatId: string | null
  @Column({ name: 'telegram_thread_id', type: 'int', nullable: true })
  telegramThreadId: number | null
  @Column({ name: 'board_id', type: 'varchar', nullable: true }) boardId:
    string | null
}
