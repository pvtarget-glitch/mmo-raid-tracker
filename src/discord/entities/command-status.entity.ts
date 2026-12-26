import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('command_status')
export class CommandStatus {
  @PrimaryGeneratedColumn()
  id: number

  @Column()
  commandName: string

  @Column({ nullable: true })
  guildId?: string // null = global setting

  @Column({ default: true })
  enabled: boolean

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date

  @Column({ name: 'usage_count', default: 0 }) usageCount: number
  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt: Date | null
}
