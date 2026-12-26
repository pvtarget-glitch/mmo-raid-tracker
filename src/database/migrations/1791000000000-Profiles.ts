import { MigrationInterface, QueryRunner } from 'typeorm'

export class Profiles1791000000000 implements MigrationInterface {
  name = 'Profiles1791000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "image_url" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "image_display_mode" character varying NOT NULL DEFAULT 'thumbnail'`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "embed_color" character varying NOT NULL DEFAULT '#9b59b6'`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" ADD "location" character varying`,
    )
    await queryRunner.query(`ALTER TABLE "custom_bosses" ADD "notes" text`)
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "image_url" character varying`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "image_display_mode" character varying NOT NULL DEFAULT 'thumbnail'`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "embed_color" character varying NOT NULL DEFAULT '#9b59b6'`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" ADD "location" character varying`,
    )
    await queryRunner.query(`ALTER TABLE "boss_settings" ADD "notes" text`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "boss_settings" DROP COLUMN "notes"`)
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "location"`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "embed_color"`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "image_display_mode"`,
    )
    await queryRunner.query(
      `ALTER TABLE "boss_settings" DROP COLUMN "image_url"`,
    )
    await queryRunner.query(`ALTER TABLE "custom_bosses" DROP COLUMN "notes"`)
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "location"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "embed_color"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "image_display_mode"`,
    )
    await queryRunner.query(
      `ALTER TABLE "custom_bosses" DROP COLUMN "image_url"`,
    )
  }
}
