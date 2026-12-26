import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm'

@Entity('boss_settings')
export class BossSettings {
  @PrimaryColumn({ name: 'guild_id', type: 'varchar', length: 32 })
  guildId: string

  @PrimaryColumn({ name: 'boss_name', type: 'varchar', length: 64 })
  bossName: string

  @Column({ name: 'respawn_timer_hours', type: 'real', default: 0 })
  respawnHours: number

  @Column({ name: 'spawn_window_hours', type: 'real', default: 4 })
  spawnWindowHours: number

  @UpdateDateColumn({ name: 'last_updated' })
  lastUpdated: Date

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
