import { MigrationInterface, QueryRunner } from 'typeorm'

export class Base1780000000000 implements MigrationInterface {
  name = 'Base1780000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "settings_logs" ("id" SERIAL NOT NULL, "guild_id" character varying(32) NOT NULL, "guild_name" character varying(128) NOT NULL, "action" character varying(64) NOT NULL, "target_boss" character varying(64) NOT NULL, "old_values" jsonb, "new_values" jsonb, "user_id" character varying(32) NOT NULL, "user_tag" character varying(128) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_11b3c99c8a5dba9dc54cb3a4728" PRIMARY KEY ("id"))`,
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bc7c6619a216e5f4b81a6236b5" ON "settings_logs" ("guild_id") `,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "kill_logs" ("id" SERIAL NOT NULL, "guild_id" character varying(32) NOT NULL, "guild_name" character varying(128) NOT NULL, "boss_name" character varying(64) NOT NULL, "who_killed" character varying(32) NOT NULL, "drop_result" character varying(32) NOT NULL, "respawn_hours" real NOT NULL, "tod_utc" TIMESTAMP WITH TIME ZONE NOT NULL, "window_start" TIMESTAMP WITH TIME ZONE NOT NULL, "window_end" TIMESTAMP WITH TIME ZONE NOT NULL, "offset_minutes" integer NOT NULL DEFAULT '0', "reported_by_id" character varying(32) NOT NULL, "reported_by_tag" character varying(128) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0f3c106745c544ffe7f29231c8d" PRIMARY KEY ("id"))`,
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_431d863ce0e315a8756ea8c97c" ON "kill_logs" ("guild_id") `,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "guild_configs" ("guild_id" character varying(32) NOT NULL, "guild_name" character varying(128) NOT NULL, "admin_channel_id" character varying(32), "voice_channel_id" character varying(32), "category_id" character varying(32), "language" character varying(5) NOT NULL DEFAULT 'en', "joined_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d30f08272cb48cc3f4544c1f975" PRIMARY KEY ("guild_id"))`,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "custom_bosses" ("id" SERIAL NOT NULL, "guild_id" character varying(32) NOT NULL, "boss_name" character varying(64) NOT NULL, "display_name" character varying(128) NOT NULL, "respawn_hours" real NOT NULL, "spawn_window_hours" real NOT NULL DEFAULT '4', "created_by_id" character varying(32) NOT NULL, "created_by_tag" character varying(128) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_custom_boss_guild_name" UNIQUE ("guild_id", "boss_name"), CONSTRAINT "PK_b58690aba8b418eff857a5aa3e3" PRIMARY KEY ("id"))`,
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_105c6525da8a596f83cf9135c4" ON "custom_bosses" ("guild_id") `,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "command_status" ("id" SERIAL NOT NULL, "commandName" character varying NOT NULL, "guildId" character varying, "enabled" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d1949af75fafc157923698d2439" PRIMARY KEY ("id"))`,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "boss_settings" ("guild_id" character varying(32) NOT NULL, "boss_name" character varying(64) NOT NULL, "respawn_timer_hours" real NOT NULL DEFAULT '0', "spawn_window_hours" real NOT NULL DEFAULT '4', "last_updated" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_dd3a96d5f83ef5324ab108d2cd3" PRIMARY KEY ("guild_id", "boss_name"))`,
    )
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "admin_notifications" ("id" SERIAL NOT NULL, "guild_id" character varying(32), "title" character varying(256) NOT NULL, "message" text NOT NULL, "type" character varying(32) NOT NULL DEFAULT 'info', "sent_by_id" character varying(32) NOT NULL, "sent_by_tag" character varying(128) NOT NULL, "guilds_reached" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1fecd1cab747b7ab6e850091901" PRIMARY KEY ("id"))`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "admin_notifications"`)
    await queryRunner.query(`DROP TABLE "boss_settings"`)
    await queryRunner.query(`DROP TABLE "command_status"`)
    await queryRunner.query(
      `DROP INDEX "public"."IDX_105c6525da8a596f83cf9135c4"`,
    )
    await queryRunner.query(`DROP TABLE "custom_bosses"`)
    await queryRunner.query(`DROP TABLE "guild_configs"`)
    await queryRunner.query(
      `DROP INDEX "public"."IDX_431d863ce0e315a8756ea8c97c"`,
    )
    await queryRunner.query(`DROP TABLE "kill_logs"`)
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bc7c6619a216e5f4b81a6236b5"`,
    )
    await queryRunner.query(`DROP TABLE "settings_logs"`)
  }
}
