import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm'

@Entity('admin_notifications')
export class AdminNotification {
  @PrimaryGeneratedColumn()
  id: number

  /** null = отправлено всем гильдиям, иначе — конкретной */
  @Column({ name: 'guild_id', type: 'varchar', length: 32, nullable: true })
  guildId: string | null

  @Column({ name: 'title', type: 'varchar', length: 256 })
  title: string

  @Column({ name: 'message', type: 'text' })
  message: string

  /** 'info' | 'warning' | 'maintenance' | 'update' */
  @Column({ name: 'type', type: 'varchar', length: 32, default: 'info' })
  type: string

  @Column({ name: 'sent_by_id', type: 'varchar', length: 32 })
  sentById: string

  @Column({ name: 'sent_by_tag', type: 'varchar', length: 128 })
  sentByTag: string

  /** Количество гильдий, в которые отправлено */
  @Column({ name: 'guilds_reached', type: 'int', default: 0 })
  guildsReached: number

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date
}
