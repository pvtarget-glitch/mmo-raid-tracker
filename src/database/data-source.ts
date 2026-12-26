import { DataSource } from 'typeorm'
import { secretFile } from '../setup/state'

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: secretFile('db'),
  database: process.env.DB_NAME || 'scp_raid_tracker',
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
})
