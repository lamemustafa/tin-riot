// Every number that decides how the game feels lives here.
// Units: world units, seconds, radians. Y grows downwards, so a smaller y is higher up.
export const STEP = 1 / 60

export const BODY = {
  w: 18, h: 26, hp: 130, // half sizes
  run: 385, groundAccel: 4600, groundBrake: 4400, airAccel: 2700, airBrake: 900,
  gravity: 1750, drop: 1500, fall: 880, dive: 1180,
  jump: 640, cut: 0.45, coyote: 0.09, early: 0.13,
  // Hold up and the jump turns into flight, as long as the tank lasts. It fills only on the ground.
  climb: 390, thrust: 3600, tank: 0.62, refuel: 2.6,
  dashSpeed: 930, dashTime: 0.16, dashWait: 1.25, dashExit: 0.45,
  step: 18, respawn: 2, land: 0.75, safe: 1.8, mend: 25, // land: the next body's spot is chosen this long before it drops
  // mend: health for beating somebody
  calm: 4.5, heal: 13, // out of trouble this long, a body mends itself
}

// Ten robots, a mountain, and the melt.
export const RULES = {
  robots: 10, count: 3, tiers: 9, tier: 232,
  // Each surge swallows one storey. `at` is when the siren starts, seconds after "go".
  siren: 3.5, rise: 5, surges: 8,
  rebuilt: 4, // a beaten robot is rebuilt until this siren sounds. After that everybody is on their last body
  spare: 4, // beat this many and you carry one spare body into the end
  last: 11, creep: 16, // then the melt climbs over the summit, slowly, without stopping
  chute: 1.5, // supplies fall this long after a surge has settled
}
// When the sirens sound, in seconds. Each tower has one of these, so nobody can play by the clock.
export const RHYTHMS = [[18, 34, 49, 63, 76, 88, 99, 109], [12, 25, 39, 55, 71, 85, 97, 108], [24, 41, 55, 66, 76, 86, 96, 107]]
// One odd rule for a whole match. "Today" always has one; a Riot sometimes does.
export const TWISTS = {
  thumpers: { name: 'Thumper night', line: 'Every gun lying about is a Thumper', gun: 'thumper' },
  needles: { name: 'Hold your breath', line: 'Every gun lying about is a Needle', gun: 'needle' },
  shells: { name: 'Shell shock', line: 'Every gun lying about is a Splitter', gun: 'splitter' },
  springs: { name: 'Spring clean', line: 'Everybody starts with Bed springs', part: 'springs' },
  birds: { name: 'Bird day', line: 'Everybody starts with a Tin bird', part: 'bird' },
  saws: { name: 'Mind the blades', line: 'Everybody starts with a Saw belt', part: 'saws' },
  rubber: { name: 'Bouncy house', line: 'Everybody starts with Rubber rounds', part: 'rubber' },
  rams: { name: 'Bumper cars', line: 'Everybody starts with a Ram plate', part: 'ram' },
  hurry: { name: 'Boiling over', line: 'The melt is in a hurry', fast: 0.78 },
  rich: { name: 'Payday', line: 'Twice as many crates', crates: 2 },
}
export const TWIST_IDS = Object.keys(TWISTS)
export const MELT = { damage: 34, throw: 980, again: 0.55, burn: 1 }

// One tap: a wall on the ground, a floor in the air.
export const PLATE = { max: 2, wait: 4.5, long: 104, thick: 15, hp: 62, life: 9, ahead: 62 }

// What a gun does alone. Parts are laid on top of it in kit().
export const GUNS = {
  tapper: { name: 'Tapper', line: 'Never runs dry', ammo: Infinity, rate: 5.4, damage: 12.5, speed: 1250, life: 0.52, spread: 0.014, pellets: 1, kick: 22, push: 55, radius: 5 },
  stitcher: { name: 'Stitcher', line: 'Hold it on them', ammo: 120, rate: 14, damage: 8.4, speed: 1350, life: 0.44, spread: 0.06, pellets: 1, kick: 24, push: 36, radius: 4 },
  splitter: { name: 'Splitter', line: 'Fire down to leap', ammo: 16, rate: 1.55, damage: 8.6, speed: 1250, life: 0.24, spread: 0.035, pellets: 7, fan: 0.062, kick: 560, push: 95, radius: 4.5 },
  thumper: { name: 'Thumper', line: 'Lob it over cover', ammo: 14, rate: 1.55, damage: 26, speed: 860, life: 1.5, spread: 0.01, pellets: 1, kick: 170, push: 120, radius: 10, gravity: 1150, bounces: 1, bounce: 0.5, burst: { radius: 106, damage: 38, push: 520 } },
  needle: { name: 'Needle', line: 'Lines up, then hits hard', ammo: 10, rate: 0.95, damage: 74, speed: 3600, life: 0.36, spread: 0, pellets: 1, kick: 260, push: 420, radius: 6, wind: 0.34, pierce: 1 },
  ripper: { name: 'Ripper', line: 'Saws bank off walls', ammo: 28, rate: 2.7, damage: 25, speed: 800, life: 1.5, spread: 0.01, pellets: 1, kick: 80, push: 150, radius: 11, bounces: 4, bounce: 1 },
  drumroll: { name: 'Drumroll', line: 'Fire down to hover', ammo: 200, rate: 17, damage: 9, speed: 1200, life: 0.46, spread: 0.055, pellets: 1, kick: 62, push: 30, radius: 4.5, spin: 0.2 },
}
export const GUN_IDS = Object.keys(GUNS)
export const FOUND_GUNS = GUN_IDS.slice(1)

// Parts come off beaten robots. Each one can be seen on the body and felt in the hand. `side` is what it changes.
export const PARTS = {
  twin: { name: 'Twin barrel', hint: '+1 shot', line: 'One more shot, side by side', side: 'gun', max: 3 },
  bore: { name: 'Big bore', hint: 'hits harder', line: 'Fat shots that hit harder', side: 'gun', max: 3 },
  crank: { name: 'Fast crank', hint: 'faster fire', line: 'Fires faster', side: 'gun', max: 3 },
  rubber: { name: 'Rubber rounds', hint: 'shots bounce', line: 'Shots bounce off walls', side: 'gun', max: 2 },
  popcorn: { name: 'Popcorn', hint: 'shots burst', line: 'Shots burst where they land', side: 'gun', max: 2 },
  wire: { name: 'Loose wire', hint: 'hits spread', line: 'Hits jump to a second robot', side: 'gun', max: 2 },
  kicker: { name: 'Kicker', hint: 'throws them', line: 'Hits throw them, and hurt more', side: 'gun', max: 2 },
  tail: { name: 'Back pipe', hint: 'fires behind', line: 'Also fires behind you', side: 'gun', max: 1 },
  siphon: { name: 'Siphon', hint: 'hits heal you', line: 'Your hits mend you', side: 'gun', max: 2 },
  springs: { name: 'Bed springs', hint: 'high jumps', line: 'Jump higher, stamp on heads', side: 'body', max: 2 },
  tank: { name: 'Second tank', hint: 'flies longer', line: 'Fly much longer', side: 'body', max: 2 },
  ram: { name: 'Ram plate', hint: 'dash hurts', line: 'Your dash hits like a truck', side: 'body', max: 2 },
  coil: { name: 'Quick coil', hint: '+1 dash', line: 'Dash again, and dashing loads the gun', side: 'body', max: 2 },
  boiler: { name: 'Boiler plate', hint: '+30 health', line: 'More health, right now', side: 'body', max: 3 },
  saws: { name: 'Saw belt', hint: 'cuts close by', line: 'Blades circle you', side: 'body', max: 3 },
  bird: { name: 'Tin bird', hint: 'extra shots', line: 'It shoots when you do', side: 'body', max: 3 },
  wax: { name: 'Wax boots', hint: 'melt hurts less', line: 'The melt only tickles', side: 'body', max: 1 },
  mason: { name: 'Mason', hint: '+1 plate', line: 'A third plate, and all are tougher', side: 'body', max: 2 },
  vent: { name: 'Hot vent', hint: 'jet burns', line: 'Your jet burns what is below', side: 'body', max: 2 },
  fuse: { name: 'Short fuse', hint: 'blast when low', line: 'You blow up when badly hurt', side: 'body', max: 2 },
}
export const PART_IDS = Object.keys(PARTS)
// As many copies as a part allows, and it turns into something with a name of its own.
export const FORMS = {
  twin: ['Pipe organ', 'One more barrel still'], bore: ['Cannon', 'Bullets go through robots'], crank: ['Overclocked', 'Faster than it should be'], rubber: ['Pinball', 'Every bounce hits harder'],
  popcorn: ['Fireworks', 'Much bigger bursts'], wire: ['Thunderhead', 'Hits jump to two robots'], kicker: ['Catapult', 'Hits send them flying'], siphon: ['Leech', 'Your hits mend you well'],
  springs: ['Grasshopper', 'Stamps hit twice as hard'], tank: ['Rocket', 'The tank fills in the air'], ram: ['Freight train', 'A hit gives the dash back'], coil: ['Blur', 'Faster feet, faster dashes'],
  boiler: ['Vault', 'You mend twice as fast'], saws: ['Buzzsaw', 'The blades reach further'], bird: ['Flock', 'The birds hit harder'], mason: ['Fortress', 'More health, plates come fast'],
  vent: ['Volcano', 'The jet burns further'], fuse: ['Big bang', 'A blast you can use twice'],
}

export const OIL = 40, CAN = { crates: 9, guns: 11, oils: 5, crateHp: 26, choose: 7, arm: 0.55, slots: 6 } // six parts fit on a body; a seventh pushes the oldest one off
export const SAW = { reach: 62, wide: 1.4, damage: 13, every: 0.42, turn: 4.4 }
export const RAM = { damage: 27, push: 640 }
export const STAMP = { damage: 28, above: 14 }
export const FUSE = { at: 38, wait: 9, radius: 165, damage: 34, push: 620 }

// The gun in the hand with every part laid on it. Worked out once per set of parts.
const made = new Map()
export function kit(f) {
  const key = f.gun + '|' + f.kit
  let g = made.get(key)
  if (g) return g
  const n = {}; for (const p of f.parts) n[p] = (n[p] || 0) + 1
  const base = GUNS[f.gun], full = (p) => FORMS[p] && n[p] >= PARTS[p].max, barrels = 1 + (n.twin || 0) + (full('twin') ? 1 : 0), bore = n.bore || 0
  // Guns that already hit in one lump gain less per part, so nothing beats a fresh robot in one shot.
  const lump = base.pellets > 1 || base.damage > 60, per = lump ? [0.14, 0.2] : [0.2, 0.28]
  g = {
    ...base, id: f.gun, n, barrels,
    damage: base.damage * (1 + per[0] * bore) * (1 + per[1] * (barrels - 1)) * (1 + 0.07 * (n.kicker || 0) + (full('kicker') ? 0.08 : 0)) / barrels,
    radius: base.radius * (1 + 0.5 * bore), rate: base.rate * (1 + 0.22 * (n.crank || 0)) * (full('crank') ? 1.12 : 1), pierce: base.pierce || (full('bore') && !base.burst ? 1 : 0), ripen: full('rubber') ? 1.3 : 1, arcs: full('wire') ? 2 : 1,
    bounces: (base.bounces || 0) + 2 * (n.rubber || 0), bounce: base.bounce || 0.96, bouncy: !!n.rubber,
    life: base.life * (n.rubber ? 1.35 : 1), push: base.push * (1 + 0.8 * (n.kicker || 0)) + 40 * (n.kicker || 0) / (base.pellets > 1 || base.rate > 10 ? 3 : 1),
    burst: n.popcorn && !base.burst ? { radius: 46 + 14 * n.popcorn + (full('popcorn') ? 22 : 0), damage: base.damage * (0.22 + 0.11 * n.popcorn), push: 110 } : base.burst && n.popcorn ? { ...base.burst, radius: base.burst.radius * (1 + 0.22 * n.popcorn) } : base.burst,
    wire: n.wire ? 0.35 + 0.2 * n.wire : 0, siphon: 0.17 * (n.siphon || 0) + (full('siphon') ? 0.12 : 0), tail: !!n.tail,
    form: Object.fromEntries(Object.keys(n).filter(full).map((p) => [p, true])), airfuel: full('tank') ? 0.3 : 0, dashRest: full('coil') ? 0.5 : 1, heal: full('boiler') ? 2.2 : 1, plateRest: full('mason') ? 0.55 : 1,
    run: BODY.run * (full('coil') ? 1.14 : 1), hp: BODY.hp + 30 * (n.boiler || 0) + (full('mason') ? 25 : 0), tank: BODY.tank * (1 + 0.75 * (n.tank || 0)), jump: BODY.jump * (1 + 0.17 * (n.springs || 0)),
    dashes: 1 + (n.coil || 0), plates: PLATE.max + (n.mason || 0), plateHp: PLATE.hp * (1 + 0.7 * (n.mason || 0)),
  }
  g.reach = Math.min(g.gravity ? 620 : 1150, base.speed * base.life + 20)
  if (made.size > 4000) made.clear()
  made.set(key, g)
  return g
}
