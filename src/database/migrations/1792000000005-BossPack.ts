import { MigrationInterface, QueryRunner } from 'typeorm'
export class BossPack1792000000005 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `CREATE TABLE boss_pack(guild_id text,boss_name text,category text,disabled boolean,x real,y real,PRIMARY KEY(guild_id,boss_name))`,
    )
  }
  async down(q: QueryRunner) {
    await q.query(`DROP TABLE boss_pack`)
  }
}
