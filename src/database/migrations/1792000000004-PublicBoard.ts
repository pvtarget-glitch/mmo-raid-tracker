import { MigrationInterface, QueryRunner } from 'typeorm'
export class PublicBoard1792000000004 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `CREATE TABLE public_boards(guild_id text PRIMARY KEY, token text UNIQUE NOT NULL)`,
    )
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE public_boards`)
  }
}
