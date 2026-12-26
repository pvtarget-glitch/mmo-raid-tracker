import { MigrationInterface, QueryRunner } from 'typeorm'
export class SetupConfig1792000000009 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE setup_config (
      id smallint PRIMARY KEY CHECK (id=1),
      is_completed boolean NOT NULL DEFAULT false,
      encrypted_secrets text,
      client_id text,
      owner_ids text[] NOT NULL DEFAULT '{}',
      completed_at timestamptz,
      CHECK ((NOT is_completed AND encrypted_secrets IS NULL AND client_id IS NULL AND completed_at IS NULL) OR
             (is_completed AND encrypted_secrets IS NOT NULL AND client_id IS NOT NULL AND completed_at IS NOT NULL))
    )`)
    await q.query('INSERT INTO setup_config(id) VALUES(1)')
  }
  async down(q: QueryRunner) { await q.query('DROP TABLE setup_config') }
}
