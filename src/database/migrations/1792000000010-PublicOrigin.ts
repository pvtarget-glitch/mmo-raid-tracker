import { MigrationInterface, QueryRunner } from 'typeorm'
import { legacyPublicOrigin } from '../../api/auth/origin'

export class PublicOrigin1792000000010 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query('ALTER TABLE setup_config ADD COLUMN public_origin text')
    // Completed 5.1.0 installations used the explicit environment value, or localhost/API_PORT.
    // Incomplete setups must choose their address through the authenticated wizard.
    await q.query('UPDATE setup_config SET public_origin=$1 WHERE is_completed', [legacyPublicOrigin().origin])
    await q.query(`ALTER TABLE setup_config ADD CONSTRAINT setup_public_origin_state
      CHECK ((is_completed AND public_origin IS NOT NULL) OR (NOT is_completed AND public_origin IS NULL))`)
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE setup_config DROP CONSTRAINT setup_public_origin_state')
    await q.query('ALTER TABLE setup_config DROP COLUMN public_origin')
  }
}
