import { MigrationInterface, QueryRunner } from 'typeorm'
export class Roster1792000000007 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE raid_roster(guild_id text,log_id integer REFERENCES kill_logs(id) ON DELETE CASCADE,user_id text,tag text,job text,PRIMARY KEY(guild_id,log_id,user_id));
CREATE TABLE loot_awards(guild_id text,request_id uuid,user_id text,item text,cost integer CHECK(cost>=0),actor text,created_at timestamptz DEFAULT now(),PRIMARY KEY(guild_id,request_id));
CREATE VIEW dkp_balance AS SELECT a.guild_id,a.user_id,(array_agg(a.user_tag ORDER BY a.checked_in_at DESC))[1] AS tag,count(*)::int AS earned,count(*)-coalesce((SELECT sum(cost) FROM loot_awards l WHERE l.guild_id=a.guild_id AND l.user_id=a.user_id),0) AS balance FROM raid_attendances a GROUP BY a.guild_id,a.user_id`)
  }
  async down(q: QueryRunner) {
    await q.query(`DROP VIEW dkp_balance;DROP TABLE loot_awards,raid_roster`)
  }
}
