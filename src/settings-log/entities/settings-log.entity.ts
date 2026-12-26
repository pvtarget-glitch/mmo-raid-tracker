import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm'

export enum SettingsAction {
  BOSS_SETUP = 'boss_setup',
  CUSTOM_BOSS_CREATE = 'custom_boss_create',
  CUSTOM_BOSS_EDIT = 'custom_boss_edit',
  CUSTOM_BOSS_DELETE = 'custom_boss_delete',
  COMMAND_TOGGLE = 'command_toggle',
}

@Entity('settings_logs')
export class SettingsLog {
  @PrimaryGeneratedColumn()
  id: number

  @Index()
  @Column({ name: 'guild_id', type: 'varchar', length: 32 })
  guildId: string

  @Column({ name: 'guild_name', type: 'varchar', length: 128 })
  guildName: string

  @Column({ name: 'action', type: 'varchar', length: 64 })
  action: SettingsAction

  @Column({ name: 'target_boss', type: 'varchar', length: 64 })
  targetBoss: string

  /** JSON со старыми значениями */
  @Column({ name: 'old_values', type: 'jsonb', nullable: true })
  oldValues: Record<string, any> | null

  /** JSON с новыми значениями */
  @Column({ name: 'new_values', type: 'jsonb', nullable: true })
  newValues: Record<string, any> | null

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string

  @Column({ name: 'user_tag', type: 'varchar', length: 128 })
  userTag: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
