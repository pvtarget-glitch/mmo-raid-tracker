import {
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm'

@Entity('kill_logs')
export class KillLog {
  @DeleteDateColumn({ name: 'undone_at', type: 'timestamptz' })
  undoneAt: Date | null
  @PrimaryGeneratedColumn()
  id: number

  @Index()
  @Column({ name: 'guild_id', type: 'varchar', length: 32 })
  guildId: string

  @Column({ name: 'guild_name', type: 'varchar', length: 128 })
  guildName: string

  @Column({ name: 'boss_name', type: 'varchar', length: 64 })
  bossName: string

  @Column({ name: 'who_killed', type: 'varchar', length: 32 })
  whoKilled: string // 'Ally' | 'Enemy'

  @Column({ name: 'drop_result', type: 'varchar', length: 128 })
  dropResult: string // 'dropped' | 'not dropped'

  @Column({ name: 'respawn_hours', type: 'real' })
  respawnHours: number

  @Column({ name: 'tod_utc', type: 'timestamptz' })
  todUtc: Date

  @Column({ name: 'window_start', type: 'timestamptz' })
  windowStart: Date

  @Column({ name: 'window_end', type: 'timestamptz' })
  windowEnd: Date

  @Column({ name: 'offset_minutes', type: 'int', default: 0 })
  offsetMinutes: number

  @Column({ name: 'reported_by_id', type: 'varchar', length: 32 })
  reportedById: string

  @Column({ name: 'reported_by_tag', type: 'varchar', length: 128 })
  reportedByTag: string

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null
  @Column({ name: 'notice_stage', default: 99 }) noticeStage: number
  @Column({ name: 'notice_ids', type: 'simple-array', nullable: true })
  noticeIds: string[] | null
}
