// ─── Boss type enum ────────────────────────────────────
export enum BossType {
  RAID = 'raid',
  EPIC = 'epic',
  NOBLESS = 'nobless',
}

// ─── Boss list with defaults ───────────────────────────
export interface BossDefaults {
  respawnHours: number
  spawnWindowHours: number
  type: BossType
}

export const BOSS_DEFAULTS: Record<string, BossDefaults> = {
  // Epic
  'queen-ant': { respawnHours: 24, spawnWindowHours: 4, type: BossType.EPIC },
  zaken: { respawnHours: 45, spawnWindowHours: 4, type: BossType.EPIC },
  baium: { respawnHours: 125, spawnWindowHours: 4, type: BossType.EPIC },
  antharas: { respawnHours: 192, spawnWindowHours: 4, type: BossType.EPIC },
  valakas: { respawnHours: 264, spawnWindowHours: 4, type: BossType.EPIC },
  core: { respawnHours: 48, spawnWindowHours: 4, type: BossType.EPIC },
  orfen: { respawnHours: 33, spawnWindowHours: 4, type: BossType.EPIC },
  frintezza: { respawnHours: 48, spawnWindowHours: 4, type: BossType.EPIC },

  // Nobless
  cabrio: { respawnHours: 12, spawnWindowHours: 9, type: BossType.NOBLESS },
  hallate: { respawnHours: 12, spawnWindowHours: 9, type: BossType.NOBLESS },
  kernon: { respawnHours: 12, spawnWindowHours: 9, type: BossType.NOBLESS },
  golkonda: { respawnHours: 12, spawnWindowHours: 9, type: BossType.NOBLESS },
  barakiel: { respawnHours: 12, spawnWindowHours: 9, type: BossType.NOBLESS },
}
