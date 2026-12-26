import { MigrationInterface, QueryRunner } from 'typeorm'
export class Maintenance1792000000008 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `CREATE TABLE maintenance(kind text PRIMARY KEY,requested_at timestamptz DEFAULT now(),state text DEFAULT 'pending',actor text)`,
    )
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE maintenance`)
  }
}
