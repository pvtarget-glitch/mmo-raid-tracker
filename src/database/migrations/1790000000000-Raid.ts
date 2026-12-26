import { MigrationInterface, QueryRunner } from 'typeorm'

export class Raid1790000000000 implements MigrationInterface {
  name = 'Raid1790000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "raid_attendances" ("guild_id" character varying NOT NULL, "kill_log_id" integer NOT NULL, "user_id" character varying NOT NULL, "boss_name" character varying NOT NULL, "user_tag" character varying NOT NULL, "checked_in_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_53278ff1abbeb35cc69270bfbf2" PRIMARY KEY ("guild_id", "kill_log_id", "user_id"))`,
    )
    await queryRunner.query(
      `CREATE TABLE "raid_subscriptions" ("guild_id" character varying NOT NULL, "boss_name" character varying NOT NULL, "user_id" character varying NOT NULL, CONSTRAINT "PK_582b45250eb07fad333a8b00031" PRIMARY KEY ("guild_id", "boss_name", "user_id"))`,
    )
    await queryRunner.query(
      `ALTER TABLE "kill_logs" ADD "closed_at" TIMESTAMP WITH TIME ZONE`,
    )
    await queryRunner.query(
      `ALTER TABLE "kill_logs" ADD "notice_stage" integer NOT NULL DEFAULT '99'`,
    )
    await queryRunner.query(`ALTER TABLE "kill_logs" ADD "notice_ids" text`)
    await queryRunner.query(
      `ALTER TABLE "guild_configs" ADD "game_preset" character varying NOT NULL DEFAULT 'lineage2'`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" ADD "telegram_chat_id" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" ADD "telegram_thread_id" integer`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" ADD "board_id" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "command_status" ADD "usage_count" integer NOT NULL DEFAULT '0'`,
    )
    await queryRunner.query(
      `ALTER TABLE "command_status" ADD "last_used_at" TIMESTAMP WITH TIME ZONE`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "mention_role_id" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "track_drop" boolean NOT NULL DEFAULT true`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "drop_label" character varying NOT NULL DEFAULT 'Drop'`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "mention_role_id" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "track_drop" boolean NOT NULL DEFAULT true`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "drop_label" character varying NOT NULL DEFAULT 'Drop'`,
    )
    await queryRunner.query(
      `ALTER TABLE "kill_logs" ALTER COLUMN "drop_result" TYPE varchar(128)`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "kill_logs" ALTER COLUMN "drop_result" TYPE varchar(32)`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "drop_label"`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "track_drop"`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "mention_role_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "drop_label"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "track_drop"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "mention_role_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "command_status" DROP COLUMN "last_used_at"`,
    )
    await queryRunner.query(
      `ALTER TABLE "command_status" DROP COLUMN "usage_count"`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" DROP COLUMN "board_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" DROP COLUMN "telegram_thread_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" DROP COLUMN "telegram_chat_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "guild_configs" DROP COLUMN "game_preset"`,
    )
    await queryRunner.query(`ALTER TABLE "kill_logs" DROP COLUMN "notice_ids"`)
    await queryRunner.query(
      `ALTER TABLE "kill_logs" DROP COLUMN "notice_stage"`,
    )
    await queryRunner.query(`ALTER TABLE "kill_logs" DROP COLUMN "closed_at"`)
    await queryRunner.query(`DROP TABLE "raid_subscriptions"`)
    await queryRunner.query(`DROP TABLE "raid_attendances"`)
  }
}
