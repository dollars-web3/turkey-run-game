// Turkey Run's world: the turkey, the farmers, everything placed along the
// road from the barnyard to the forest gate, and the rules that move them.
// The world is stepped in fixed slices (config.STEP) and knows nothing about
// the canvas or the keyboard: main.js feeds it intents, render.js draws the
// state, and events on world.events tell the sound code what just happened.

import {
  FALLING_KNIFE, GATE_X, GROUND_Y, KNIFE, PALETTE, PX_PER_METRE, SCORE, TURKEY, ZONES,
} from './config.js';
import { createFarmer, stepFarmer } from './ai.js';
import { rngRange } from './random.js';

export const ITEM_FENCE = 'fence';
export const ITEM_OVEN = 'oven';
export const ITEM_HAY = 'hay';
export const ITEM_CRATE = 'crate';
export const ITEM_PUMPKIN = 'pumpkin-patch';
export const ITEM_CORN = 'corn';
export const ITEM_PIE = 'pie';
export const ITEM_MUD = 'mud';

const COVER_KINDS = new Set([ITEM_HAY, ITEM_CRATE, ITEM_PUMPKIN]);
const SOLID_KINDS = new Set([ITEM_FENCE, ITEM_OVEN]);

const ITEM_SIZE = {
  [ITEM_FENCE]: { w: 26, h: 50 },
  [ITEM_OVEN]: { w: 96, h: 108 },
  [ITEM_HAY]: { w: 118, h: 66 },
  [ITEM_CRATE]: { w: 104, h: 92 },
  [ITEM_PUMPKIN]: { w: 122, h: 44 },
  [ITEM_CORN]: { w: 30, h: 40 },
  [ITEM_PIE]: { w: 44, h: 26 },
  [ITEM_MUD]: { w: 150, h: 12 },
};

/** Create a fresh world. `rng` is a generator from random.js (seeded per run). */
export function createWorld(rng) {
  const world = {
    rng,
    time: 0,
    turkey: {
      x: 160, y: GROUND_Y, vy: 0, onGround: true,
      width: TURKEY.width, height: TURKEY.height,
      facing: 1, runPhase: 0, hiding: false, crouching: false,
      stamina: TURKEY.maxStamina, lives: 3, sprinting: false, inMud: false,
    },
    farmers: [createFarmer(-140, 'hunter')],
    items: [],
    knives: [],
    fallingKnives: [],
    particles: [],
    events: [],
    score: 0,
    distanceScore: 0,
    corns: 0,
    cameraX: 0,
    zoneIndex: 0,
    banner: 'The Barnyard',
    bannerTime: 2.6,
    turkeyInCover: false,
    turkeyGrace: 0,
    fallingKnifeTimer: 3.5,
    brotherJoined: false,
    outcome: null, // null | 'caught' | 'escaped'
    caughtBy: '',
    nextSpawnX: 620,
    finishedAt: 0,
  };
  generateAhead(world, 3400);
  return world;
}

/** The zone record containing world x. */
function zoneAtX(x) {
  for (let i = 0; i < ZONES.length; i += 1) if (x < ZONES[i].to) return { zone: ZONES[i], index: i };
  return { zone: ZONES[ZONES.length - 1], index: ZONES.length - 1 };
}

/** Place one item of a kind at a ground x, with its size filled in. */
function placeItem(world, kind, x) {
  const size = ITEM_SIZE[kind];
  world.items.push({ kind, x, y: GROUND_Y, w: size.w, h: size.h, taken: false, seed: world.rng() });
}

/** Weighted choice of what to place next in a zone, and the gap after it. */
function nextPlacement(world, zoneIndex) {
  const roll = world.rng();
  if (zoneIndex === 0) {
    if (roll < 0.30) return { kind: ITEM_FENCE, gap: rngRange(world.rng, 620, 980) };
    if (roll < 0.52) return { kind: ITEM_HAY, gap: rngRange(world.rng, 700, 1150) };
    if (roll < 0.64) return { kind: ITEM_MUD, gap: rngRange(world.rng, 800, 1300) };
    if (roll < 0.90) return { kind: ITEM_CORN, gap: rngRange(world.rng, 260, 430) };
    return { kind: ITEM_PIE, gap: rngRange(world.rng, 900, 1400) };
  }
  if (zoneIndex === 1) {
    if (roll < 0.30) return { kind: ITEM_OVEN, gap: rngRange(world.rng, 640, 1000) };
    if (roll < 0.50) return { kind: ITEM_CRATE, gap: rngRange(world.rng, 700, 1100) };
    if (roll < 0.60) return { kind: ITEM_FENCE, gap: rngRange(world.rng, 700, 1100) };
    if (roll < 0.88) return { kind: ITEM_CORN, gap: rngRange(world.rng, 280, 460) };
    return { kind: ITEM_PIE, gap: rngRange(world.rng, 1000, 1500) };
  }
  if (roll < 0.36) return { kind: ITEM_OVEN, gap: rngRange(world.rng, 560, 880) };
  if (roll < 0.56) return { kind: ITEM_CRATE, gap: rngRange(world.rng, 620, 980) };
  if (roll < 0.68) return { kind: ITEM_PUMPKIN, gap: rngRange(world.rng, 700, 1050) };
  if (roll < 0.92) return { kind: ITEM_CORN, gap: rngRange(world.rng, 260, 420) };
  return { kind: ITEM_PIE, gap: rngRange(world.rng, 1000, 1500) };
}

/** Keep the road ahead of the turkey stocked with items, zone by zone. */
export function generateAhead(world, untilX) {
  while (world.nextSpawnX < untilX && world.nextSpawnX < GATE_X - 300) {
    const { index } = zoneAtX(world.nextSpawnX);
    const { kind, gap } = nextPlacement(world, index);
    placeItem(world, kind, world.nextSpawnX);
    if (kind === ITEM_CORN && world.rng() < 0.6) placeItem(world, ITEM_CORN, world.nextSpawnX + 64);
    world.nextSpawnX += ITEM_SIZE[kind].w + gap;
  }
}

/** Is the turkey's centre inside any cover item right now? */
function computeInCover(world) {
  const cx = world.turkey.x;
  return world.items.some((item) => COVER_KINDS.has(item.kind) && cx > item.x - 6 && cx < item.x + item.w + 6);
}

/** Overlap of two entities given by centre x, feet y, width and height (canvas y grows downward). */
function overlaps(a, b) {
  const bWidth = b.width ?? b.w;
  const bHeight = b.height ?? b.h;
  return Math.abs(a.x - b.x) * 2 < a.width + bWidth
    && (a.y - a.height) < b.y && (b.y - bHeight) < a.y;
}

function turkeyBox(turkey) {
  return { x: turkey.x, y: turkey.y, width: turkey.width * 0.8, height: turkey.crouching ? turkey.height * 0.62 : turkey.height };
}

function itemBox(item) {
  // The oven's hitbox is a touch smaller than its drawing: the door's rim and
  // chimney should not burn a turkey that clearly cleared the top.
  if (item.kind === ITEM_OVEN) return { x: item.x + item.w / 2, y: GROUND_Y, w: item.w * 0.8, h: item.h * 0.85 };
  return { x: item.x + item.w / 2, y: GROUND_Y, w: item.w, h: item.h };
}

/** Burst of feathers and leaves where something dramatic happened. */
export function burst(world, x, y, colour, count = 12, speed = 260) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y: y - 20, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 120,
      life: 0.55 + world.rng() * 0.5, maxLife: 1, size: 3 + world.rng() * 5, colour,
    });
  }
}

/** The turkey loses a feather: grace, a burst, and maybe the end of the run. */
function hurtTurkey(world, reason) {
  if (world.turkeyGrace > 0 || world.outcome) return;
  const turkey = world.turkey;
  turkey.lives -= 1;
  world.turkeyGrace = TURKEY.hurtGraceSeconds;
  burst(world, turkey.x, turkey.y, PALETTE.cream, 16, 320);
  world.events.push({ type: 'hurt', reason });
  if (turkey.lives <= 0) {
    world.outcome = 'caught';
    world.caughtBy = reason;
    world.finishedAt = world.time;
    world.events.push({ type: 'caught', reason });
  }
}

/** Spawn the knife a farmer just threw, on an arc that lands where the turkey stands. */
function throwKnife(world, farmer) {
  const turkey = world.turkey;
  const startX = farmer.x + farmer.facing * 30;
  const startY = farmer.y - 96;
  const flightTime = Math.min(1.15, Math.max(0.45, Math.abs(turkey.x - startX) / 620));
  world.knives.push({
    x: startX,
    y: startY,
    vx: (turkey.x - startX) / flightTime,
    // Solve the vertical launch speed so gravity brings the blade down on the turkey.
    vy: ((turkey.y - 26) - startY) / flightTime - 0.5 * KNIFE.gravity * flightTime,
    spin: 0,
    bornAt: world.time,
    nearMissChecked: false,
  });
}

/** Step the whole world by dt seconds under one intent {move, jumpPressed, jumpHeld, hide, sprint}. */
export function stepWorld(world, intent, dt) {
  if (world.outcome) { stepParticles(world, dt); return world; }
  world.time += dt;
  const turkey = world.turkey;

  world.turkeyGrace = Math.max(0, world.turkeyGrace - dt);
  world.bannerTime = Math.max(0, world.bannerTime - dt);

  // Cover is computed before anyone moves, so hiding and sight checks this
  // step all read the same, current answer.
  world.turkeyInCover = computeInCover(world);
  stepTurkey(world, intent, dt);
  world.turkeyInCover = computeInCover(world);

  for (const farmer of world.farmers) stepFarmer(farmer, world, dt);
  handleFarmerEvents(world);
  stepKnives(world, dt);
  stepFallingKnives(world, dt);
  stepParticles(world, dt);
  stepZones(world);
  generateAhead(world, turkey.x + 3600);

  // The camera keeps the turkey a third of the way across the screen.
  world.cameraX = Math.max(0, Math.min(turkey.x - 360, GATE_X + 900 - 1280));
  return world;
}

/** Move the turkey itself: running, sprinting, jumping, hiding, mud. */
function stepTurkey(world, intent, dt) {
  const turkey = world.turkey;
  turkey.inMud = world.items.some((item) => item.kind === ITEM_MUD
    && turkey.x > item.x && turkey.x < item.x + item.w && turkey.onGround);

  const sprinting = intent.sprint && intent.move > 0 && turkey.stamina > 1 && !turkey.inMud;
  turkey.sprinting = sprinting;
  if (sprinting) turkey.stamina = Math.max(0, turkey.stamina - TURKEY.staminaDrain * dt);
  else turkey.stamina = Math.min(TURKEY.maxStamina, turkey.stamina + TURKEY.staminaRegen * dt);

  let speed = 0;
  if (intent.move > 0) speed = sprinting ? TURKEY.sprintSpeed : TURKEY.runSpeed;
  if (intent.move < 0) speed = -TURKEY.backSpeed;
  if (turkey.inMud) speed *= 0.45;
  turkey.x = Math.max(60, turkey.x + speed * dt);
  if (speed !== 0) {
    turkey.facing = Math.sign(speed);
    turkey.runPhase += Math.abs(speed) * dt * 0.045;
  }

  if (intent.jumpPressed && turkey.onGround) {
    turkey.vy = -TURKEY.jumpVelocity;
    turkey.onGround = false;
    world.events.push({ type: 'jump' });
  }
  if (!turkey.onGround) {
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= GROUND_Y) { turkey.y = GROUND_Y; turkey.vy = 0; turkey.onGround = true; }
  }

  turkey.crouching = intent.hide && turkey.onGround;
  turkey.hiding = turkey.crouching && world.turkeyInCover;

  // Solid obstacles and pickups.
  const box = turkeyBox(turkey);
  for (const item of world.items) {
    if (item.taken) continue;
    if (Math.abs(item.x + item.w / 2 - turkey.x) > 260) continue;
    if (SOLID_KINDS.has(item.kind) && overlaps(box, itemBox(item))) {
      hurtTurkey(world, item.kind === ITEM_OVEN ? 'the oven' : 'a fence');
      turkey.x += 90; // knocked past it, at a price
    } else if (item.kind === ITEM_CORN && overlaps(box, { ...itemBox(item), h: 74 })) {
      item.taken = true;
      world.corns += 1;
      world.score += SCORE.corn;
      turkey.stamina = Math.min(TURKEY.maxStamina, turkey.stamina + 26);
      world.events.push({ type: 'pickup', kind: 'corn', x: item.x + item.w / 2, y: GROUND_Y - 60 });
    } else if (item.kind === ITEM_PIE && overlaps(box, { ...itemBox(item), h: 60 })) {
      item.taken = true;
      world.score += SCORE.pie;
      turkey.lives = Math.min(3, turkey.lives + 1);
      world.events.push({ type: 'pickup', kind: 'pie', x: item.x + item.w / 2, y: GROUND_Y - 40 });
    }
  }

  // Distance is most of the score.
  const distanceScore = Math.floor(turkey.x / PX_PER_METRE) * SCORE.perMetre;
  if (distanceScore > world.distanceScore) {
    world.score += distanceScore - world.distanceScore;
    world.distanceScore = distanceScore;
  }

  if (turkey.x >= GATE_X) {
    world.outcome = 'escaped';
    world.score += SCORE.escapeBonus;
    world.finishedAt = world.time;
    world.events.push({ type: 'escaped' });
  }
}

/** Act on what the farmers did this step: throws become knives, grabs become hurt. Consumed events are removed, so they can never be acted on twice. */
function handleFarmerEvents(world) {
  const pending = [];
  for (const event of world.events) {
    if (event.type === 'throw') { throwKnife(world, event.farmer); continue; }
    if (event.type === 'grab') {
      hurtTurkey(world, 'the farmer');
      // She wriggles free and bolts: a grab always buys the turkey a head start.
      if (!world.outcome) world.turkey.x += 130;
      continue;
    }
    pending.push(event);
  }
  world.events = pending;
}

/** Thrown carving knives: arcs, spins, near misses and hits. */
function stepKnives(world, dt) {
  const turkey = world.turkey;
  const box = turkeyBox(turkey);
  world.knives = world.knives.filter((knife) => {
    knife.vy += KNIFE.gravity * dt;
    knife.x += knife.vx * dt;
    knife.y += knife.vy * dt;
    knife.spin += dt * 11;
    const dx = Math.abs(knife.x - turkey.x);
    const dy = Math.abs(knife.y - (turkey.y - 30));
    if (!knife.nearMissChecked && dx < 96 && dy > 60 && knife.vy > 0) {
      knife.nearMissChecked = true;
      if (dx > 44) { world.score += SCORE.nearMiss; world.events.push({ type: 'nearMiss', x: knife.x, y: knife.y }); }
    }
    if (dx < (box.width / 2 + 18) && dy < 40) {
      hurtTurkey(world, 'a carving knife');
      return false;
    }
    return knife.y < GROUND_Y + 30 && world.time - knife.bornAt < 4;
  });
}

/** Knives that rain from the kitchen sky in the later zones, telegraphed first. */
function stepFallingKnives(world, dt) {
  const { zone } = zoneAtX(world.turkey.x);
  if (zone.knifeRate > 0 && !world.outcome) {
    world.fallingKnifeTimer -= dt * zone.knifeRate;
    if (world.fallingKnifeTimer <= 0) {
      world.fallingKnifeTimer = rngRange(world.rng, 2.0, 3.6);
      const x = world.turkey.x + rngRange(world.rng, 300, 1150);
      if (x < GATE_X - 200) {
        world.fallingKnives.push({ x, y: 90, state: 'warn', warnTime: 0.9, speed: FALLING_KNIFE.speed });
        world.events.push({ type: 'knifeWarn', x });
      }
    }
  }
  const turkey = world.turkey;
  world.fallingKnives = world.fallingKnives.filter((knife) => {
    if (knife.state === 'warn') {
      knife.warnTime -= dt;
      if (knife.warnTime <= 0) { knife.state = 'fall'; world.events.push({ type: 'knifeFall' }); }
      return true;
    }
    knife.y += knife.speed * dt;
    // The blade's tip is at knife.y: it bites when it reaches the turkey's body,
    // whether the turkey is running or airborne.
    if (Math.abs(knife.x - turkey.x) < 40 && knife.y > turkey.y - turkey.height - 6 && knife.y < turkey.y + 12) {
      hurtTurkey(world, 'a falling knife');
      return false;
    }
    if (knife.y >= GROUND_Y) {
      burst(world, knife.x, GROUND_Y, PALETTE.leafGold, 5, 130);
      return false;
    }
    return true;
  });
}

/** Feathers, leaves and sparkles drift and fade. */
function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

/** Zone changes: banners, bonuses, and the brother joining the hunt in the Kitchen. */
function stepZones(world) {
  const { index } = zoneAtX(world.turkey.x);
  if (index !== world.zoneIndex) {
    world.zoneIndex = index;
    world.banner = ZONES[index].name;
    world.bannerTime = 2.6;
    world.score += SCORE.zoneBonus;
    world.events.push({ type: 'zone', name: ZONES[index].name });
    if (index === 2 && !world.brotherJoined) {
      world.brotherJoined = true;
      const brother = createFarmer(world.turkey.x + 900, 'brother');
      brother.state = 'flank';
      world.farmers.push(brother);
      world.events.push({ type: 'brother' });
    }
  }
}
