import { MigrationInterface, QueryRunner } from 'typeorm'
export class RaidAccess1792000000003 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE raid_roles(guild_id text,role_id text,level int CHECK(level BETWEEN 0 AND 3),PRIMARY KEY(guild_id,role_id));
ALTER TABLE kill_logs ADD COLUMN undone_at timestamptz;
CREATE TABLE raid_changes(guild_id text,actor text,log_id integer,old_time timestamptz,new_time timestamptz,changed_at timestamptz DEFAULT now())`)
  }
  async down(q: QueryRunner) {
    await q.query(
      `DROP TABLE raid_roles,raid_changes;ALTER TABLE kill_logs DROP COLUMN undone_at`,
    )
  }
}
