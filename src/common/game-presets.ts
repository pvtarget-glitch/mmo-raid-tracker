import { BOSS_DEFAULTS, BossType, BossDefaults } from './boss-defaults'

interface PresetBoss extends BossDefaults {
  displayName: string
  trackDrop: boolean
  dropLabel: string
}
export type BossCatalog = Record<string, PresetBoss>

function raid(
  displayName: string,
  respawnHours: number,
  spawnWindowHours: number,
): PresetBoss {
  return {
    displayName,
    respawnHours,
    spawnWindowHours,
    type: BossType.RAID,
    trackDrop: true,
    dropLabel: 'Drop',
  }
}

function world(names: string[]): BossCatalog {
  return Object.fromEntries(
    names.map((name) => [
      name.toLowerCase().replaceAll(' ', '-'),
      raid(name, 24, 4),
    ]),
  )
}

const lineage2: BossCatalog = Object.fromEntries(
  Object.entries(BOSS_DEFAULTS).map(([key, boss]) => [
    key,
    { ...boss, displayName: key, trackDrop: true, dropLabel: 'Drop' },
  ]),
)

export const presets = {
  lineage2,
  'throne-and-liberty': world([
    'Morokai',
    'Chernobog',
    'Talus',
    'Malakar',
    'Cornelius',
    'Ahzreil',
    'Minezerok',
    'Kowazan',
    'Adentus',
    'Junobote',
    'Grand Aelon',
    'Nirma',
    'Aridus',
    'Tevent',
    'Queen Bellandir',
  ]),
  'aion-classic': {
    tahabata: raid('Tahabata', 48, 4),
    stormwing: raid('Stormwing', 48, 4),
    menotios: raid('Menotios', 24, 3),
    bollvig: raid('Bollvig Blackheart', 24, 3),
    zapiel: raid('Zapiel', 12, 2),
    jesuchi: raid('Jesuchi', 12, 2),
    bakarma: raid('Commander Bakarma', 12, 2),
  },
  'ragnarok-online': {
    baphomet: raid('Baphomet', 2, 0.17),
    'dark-lord': raid('Dark Lord', 1, 0.17),
    doppelganger: raid('Doppelganger', 2, 0.17),
    eddga: raid('Eddga', 2, 0.17),
    gtb: raid('Golden Thief Bug', 1, 0.17),
    mistress: raid('Mistress', 2, 0.17),
    'moonlight-flower': raid('Moonlight Flower', 1, 0.17),
    'orc-hero': raid('Orc Hero', 1, 0.17),
    'orc-lord': raid('Orc Lord', 2, 0.17),
    osiris: raid('Osiris', 1, 0.17),
    phreeoni: raid('Phreeoni', 2, 0.17),
    thanatos: raid('Thanatos', 2, 0.17),
    'valkyrie-randgris': raid('Valkyrie Randgris', 8, 0.17),
    beelzebub: raid('Beelzebub', 12, 0.17),
  },
  'rf-online': {
    belphegor: raid('Belphegor', 12, 2),
    'caliana-princess': raid('Caliana Princess', 8, 1),
    'queen-sindera': raid('Queen Sindera', 12, 2),
    'rock-jaw': raid('Rock Jaw', 8, 1),
    'izen-cracker': raid('Izen Cracker', 8, 1),
    thor: raid('Thor', 12, 2),
    striker: raid('Striker', 8, 1),
  },
  'black-desert': {
    'red-nose': raid('Red Nose', 12, 7),
    'dastard-bheg': raid('Dastard Bheg', 12, 7),
    'dim-tree-spirit': raid('Dim Tree Spirit', 12, 7),
    'giant-mudster': raid('Giant Mudster', 12, 7),
    katzvariak: raid('Katzvariak', 12, 7),
  },
  'albion-online': {
    'crystal-spider': raid('Crystal Spider', 4, 1),
    'aspect-earth': raid('Aspect of Earth', 6, 1),
    'aspect-fiber': raid('Aspect of Fiber', 6, 1),
    'aspect-hide': raid('Aspect of Hide', 6, 1),
    'aspect-ore': raid('Aspect of Ore', 6, 1),
    'aspect-wood': raid('Aspect of Wood', 6, 1),
    'world-boss': raid('World Boss', 6, 1),
  },
  archeage: {
    kraken: raid('Kraken', 48, 4),
    leviathan: raid('Leviathan', 72, 4),
    'red-dragon': raid('Red Dragon', 48, 4),
    anthallon: raid('Anthalon', 24, 3),
    morpheus: raid('Morpheus', 12, 2),
  },
  'wow-classic': world([
    'Azuregos',
    'Lord Kazzak',
    'Emeriss',
    'Lethon',
    'Taerar',
    'Ysondre',
  ]),
  custom: {},
} satisfies Record<string, BossCatalog>

export type GamePreset = keyof typeof presets
export const reserved = new Set(Object.values(presets).flatMap(Object.keys))
