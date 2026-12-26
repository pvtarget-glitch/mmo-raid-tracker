import { MigrationInterface, QueryRunner } from 'typeorm'
export class RaidPlans1792000000002 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `CREATE TABLE raid_plans(guild_id text,boss_name text,plan jsonb NOT NULL, PRIMARY KEY(guild_id,boss_name))`,
    )
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE raid_plans`)
  }
}
