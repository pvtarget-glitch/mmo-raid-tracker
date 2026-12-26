import { MigrationInterface, QueryRunner } from 'typeorm'
export class Reliability1792000000001 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE telegram_queue(log_id int REFERENCES kill_logs(id) ON DELETE CASCADE, stage int,chat varchar NOT NULL, topic int,body text NOT NULL,attempts int DEFAULT 0,due timestamptz DEFAULT now(),PRIMARY KEY(log_id,stage));
CREATE INDEX raid_history ON kill_logs(guild_id,boss_name,id DESC);`)
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE telegram_queue; DROP INDEX raid_history`)
  }
}
