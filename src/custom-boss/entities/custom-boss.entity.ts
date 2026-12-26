import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm'

@Entity('custom_bosses')
@Unique('UQ_custom_boss_guild_name', ['guildId', 'bossName'])
export class CustomBoss {
  @PrimaryGeneratedColumn()
  id: number

  @Index()
  @Column({ name: 'guild_id', type: 'varchar', length: 32 })
  guildId: string

  @Column({ name: 'boss_name', type: 'varchar', length: 64 })
  bossName: string

  /** Отображаемое имя (может содержать пробелы, юникод) */
  @Column({ name: 'display_name', type: 'varchar', length: 128 })
  displayName: string

  @Column({ name: 'respawn_hours', type: 'real' })
  respawnHours: number

  @Column({ name: 'spawn_window_hours', type: 'real', default: 4 })
  spawnWindowHours: number

  @Column({ name: 'created_by_id', type: 'varchar', length: 32 })
  createdById: string

  @Column({ name: 'created_by_tag', type: 'varchar', length: 128 })
  createdByTag: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date

  @Column({ name: 'mention_role_id', type: 'varchar', nullable: true })
  mentionRoleId: string | null
  @Column({ name: 'track_drop', default: true }) trackDrop: boolean
  @Column({ name: 'drop_label', default: 'Drop' }) dropLabel: string

  @Column({ name: 'image_url', type: 'varchar', nullable: true }) imageUrl:
    string | null
  @Column({ name: 'image_display_mode', default: 'thumbnail' })
  imageDisplayMode: 'thumbnail' | 'banner'
  @Column({ name: 'embed_color', default: '#9b59b6' }) embedColor: string
  @Column({ type: 'varchar', nullable: true }) location: string | null
  @Column({ type: 'text', nullable: true }) notes: string | null
}
