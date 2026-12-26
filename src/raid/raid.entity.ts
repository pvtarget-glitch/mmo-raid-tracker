import { Column, Entity, PrimaryColumn, CreateDateColumn } from 'typeorm'
@Entity('raid_attendances')
export class Attendance {
  @PrimaryColumn({ name: 'guild_id' }) guildId: string
  @PrimaryColumn({ name: 'kill_log_id' }) killLogId: number
  @PrimaryColumn({ name: 'user_id' }) userId: string
  @Column({ name: 'boss_name' }) bossName: string
  @Column({ name: 'user_tag' }) userTag: string
  @CreateDateColumn({ name: 'checked_in_at', type: 'timestamptz' })
  checkedInAt: Date
}
@Entity('raid_subscriptions')
export class Subscription {
  @PrimaryColumn({ name: 'guild_id' }) guildId: string
  @PrimaryColumn({ name: 'boss_name' }) bossName: string
  @PrimaryColumn({ name: 'user_id' }) userId: string
}
