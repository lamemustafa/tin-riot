// Every number that decides how the game feels lives here.
// Units: world units, seconds, degrees of turn in radians. Y grows downwards.
export const STEP = 1 / 60

export const BODY = {
  w: 17, h: 22, // half sizes
  hp: 130, regenAfter: 4, regen: 14,
  run: 345, groundAccel: 3400, groundBrake: 3900, airAccel: 2100, airBrake: 700,
  gravity: 1300, fall: 780,
  hop: 330, thrust: 2650, climb: 455, sink: 60,
  burn: 0.6, refuel: 1.05, refuelAir: 0.34, refuelWait: 0.12, refuelWaitAir: 0.45,
  dashSpeed: 860, dashTime: 0.15, dashWait: 1.5, dashExit: 0.5,
  step: 16, // small lips are climbed without a jump
  respawn: 1.6, safe: 1.4,
  prize: 40, // health for beating a rival, with a full pack and a ready dash, so one fight can run into the next
}

export const BOMB = { max: 2, wait: 6, throw: 620, fuse: 1.15, radius: 125, damage: 62, push: 640, gravity: 1300, bounce: 0.45 }

// `tier` holds what scrap adds. Index 0 is the gun as found.
export const GUNS = {
  popper: {
    name: 'Popper', line: 'Never runs dry', ammo: Infinity, rate: 5.5, damage: 11, speed: 1500, life: 0.6, spread: 0.02,
    pellets: 1, kick: 26, push: 60, shake: 1.6, radius: 6, length: 26, reach: 620,
    tier: [{}, { pellets: 2, damage: 8 }, { pellets: 3, damage: 8, rate: 6.2 }], fan: 0.075,
  },
  rattler: {
    name: 'Rattler', line: 'Spits hot nails', ammo: 90, rate: 13, damage: 7, speed: 1650, life: 0.45, spread: 0.075,
    pellets: 1, kick: 30, push: 48, shake: 1.9, radius: 5, length: 34, reach: 560,
    tier: [{}, { rate: 15.5, spread: 0.06 }, { rate: 17, spread: 0.06, seek: 3.2 }],
  },
  bellows: {
    name: 'Bellows', line: 'Shoot down to leap', ammo: 14, rate: 1.55, damage: 10, speed: 1450, life: 0.22, spread: 0.05,
    pellets: 8, fan: 0.055, kick: 430, push: 125, shake: 8, radius: 5, length: 24, reach: 270,
    tier: [{}, { pellets: 10 }, { pellets: 12, rate: 1.9, burn: 1 }],
  },
  longneck: {
    name: 'Longneck', line: 'One line, one hit', ammo: 9, rate: 0.95, damage: 68, speed: 3400, life: 0.7, spread: 0,
    pellets: 1, kick: 240, push: 420, shake: 9, radius: 5, length: 120, reach: 1150, pierce: 1,
    tier: [{}, { rate: 1.25 }, { rate: 1.3, burst: { radius: 80, damage: 30, push: 320 } }],
  },
  kettle: {
    name: 'Kettle', line: 'Bouncing blast', ammo: 12, rate: 1.7, damage: 0, speed: 790, life: 1.25, spread: 0.01,
    pellets: 1, kick: 150, push: 0, shake: 5, radius: 10, length: 0, reach: 520, gravity: 1050, bounces: 3, bounce: 0.62,
    burst: { radius: 105, damage: 52, push: 560 },
    tier: [{}, { split: 2 }, { split: 4 }],
  },
  magpie: {
    name: 'Magpie', line: 'Banks off walls', ammo: 24, rate: 3.1, damage: 24, speed: 1080, life: 1.4, spread: 0.01,
    pellets: 1, kick: 70, push: 210, shake: 3, radius: 9, length: 0, reach: 640, bounces: 3, bounce: 1,
    tier: [{}, { bounces: 5, damage: 26 }, { bounces: 6, damage: 26, seek: 2.4 }],
  },
}
export const GUN_IDS = Object.keys(GUNS)
export const FOUND_GUNS = GUN_IDS.slice(1)

export const SCRAP = { tiers: [0, 5, 12], drop: 2, life: 11, max: 20, pull: 130, keep: 0.5 }

export const POWERS = {
  overclock: { name: 'Overclock', line: 'Fire far faster', time: 8, rate: 1.7, run: 1.12 },
  shell: { name: 'Shell', line: 'Four plates soak hits', plates: 4, plate: 22 },
  feather: { name: 'Feather', line: 'Endless thrust', time: 10, run: 1.1 },
  mirror: { name: 'Mirror', line: 'Shots bounce back', time: 5 },
}
export const POWER_IDS = Object.keys(POWERS)
export const OIL = 45

export const RULES = {
  time: 180, overdrive: 30, count: 3,
  gunEvery: 7, gunLife: 22, powerFirst: 14, powerEvery: 20, oilEvery: 13,
  bounty: 3, // lead in points before the front runner carries a bounty
}

const merged = new Map()
export function gunStats(id, tier) {
  const key = id + tier
  if (!merged.has(key)) merged.set(key, { ...GUNS[id], ...GUNS[id].tier[tier], id, level: tier })
  return merged.get(key)
}
export function tierOf(scrap) {
  return scrap >= SCRAP.tiers[2] ? 2 : scrap >= SCRAP.tiers[1] ? 1 : 0
}
