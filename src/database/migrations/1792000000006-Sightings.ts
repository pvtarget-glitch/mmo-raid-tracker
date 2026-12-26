import { MigrationInterface, QueryRunner } from 'typeorm'
export class Sightings1792000000006 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `ALTER TABLE kill_logs ADD COLUMN seen_at timestamptz;CREATE INDEX raid_observation_time ON kill_logs(guild_id,boss_name,tod_utc DESC)`,
    )
  }
  async down(q: QueryRunner) {
    await q.query(
      `DROP INDEX raid_observation_time;ALTER TABLE kill_logs DROP COLUMN seen_at`,
    )
  }
}
