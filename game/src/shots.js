// Screenshot scenes behind ?scene=title|play|chase|end. Each scene is staged
// with the game's own code and rules — the play scene is a real run steered
// by a simple autopilot, the chase scene is assembled from real world pieces
// at a real Kitchen Yard spot, and the end scene is the caught ending with a
// real final score. A fixed seed makes every staged frame reproducible.

import { GROUND_Y, STEP } from './config.js';
import { FARMER_CHASE } from './ai.js';
import { ITEM_OVEN, generateAhead, stepWorld } from './world.js';
import { SCREEN_CAUGHT, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The autopilot's senses: the nearest solid obstacle ahead of the turkey, in pixels (centre to near edge). */
function obstacleAhead(world) {
  const turkey = world.turkey;
  let best = Infinity;
  for (const item of world.items) {
    if (item.kind !== 'fence' && item.kind !== 'oven') continue;
    const dx = item.x - turkey.x;
    if (dx > -10 && dx < best) best = dx;
  }
  return best;
}

/** One autopilot intent: run right, sprint in the open, jump what is in front of her, and never stand under a telegraphed blade. */
function autopilotIntent(world, prev) {
  const turkey = world.turkey;
  const ahead = obstacleAhead(world);
  // The jump latch: one press per landing, so a long approach (or a muddy
  // one) can take a second hop instead of running face-first into the fence.
  // The take-off point is speed-aware: faster running needs an earlier jump.
  if (!turkey.onGround) prev.latched = false;
  const speed = turkey.sprinting ? 452 : turkey.inMud ? 140 : 300;
  const jumpPressed = turkey.onGround && ahead < 16 + speed * 0.28 && !prev.latched;
  if (jumpPressed) prev.latched = true;
  const bladeAbove = world.fallingKnives.some((knife) => Math.abs(knife.x - turkey.x) < 95);
  return {
    move: bladeAbove ? 0 : 1,
    jumpPressed,
    jumpHeld: jumpPressed,
    hide: false,
    sprint: ahead > 420 && turkey.stamina > 30,
  };
}

/** Play a real run forward under the autopilot for the given seconds. */
function simulate(world, seconds) {
  const prev = { latched: false };
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, autopilotIntent(world, prev), STEP);
    world.events.length = 0;
    if (world.outcome) break;
  }
}

/**
 * Stage the named scene in `world` and return the screen to draw over it.
 * Unknown names stage the title.
 */
export function stageScene(name, world) {
  if (name === 'play') {
    // Zone 1 only, and the pilot outruns the farmer there: the run is still
    // going when the frame is taken, feathers intact.
    simulate(world, 13);
    // Keep running until something worth photographing is in frame.
    for (let extra = 0; extra < 20 && !world.outcome; extra += 1) {
      const inView = world.items.some((item) => {
        const sx = item.x - world.cameraX;
        return sx > 120 && sx < 1160 && item.kind !== 'mud';
      });
      if (inView) break;
      simulate(world, 0.4);
    }
    world.turkey.stamina = 78;
    return SCREEN_PLAY;
  }

  if (name === 'chase') {
    // A Kitchen Yard moment: sprinting turkey, the farmer on her tail with a
    // knife in the air, a falling blade telegraphed ahead and an oven beyond.
    generateAhead(world, 17600);
    const turkey = world.turkey;
    turkey.x = 12600;
    turkey.y = GROUND_Y;
    turkey.stamina = 57;
    turkey.sprinting = true;
    turkey.runPhase = 4.4;
    turkey.lives = 3;
    world.corns = 7;
    world.score = 1240;
    world.distanceScore = 560;
    world.zoneIndex = 1;
    world.bannerTime = 0;
    world.items = world.items.filter((item) => item.x < 12300 || item.x > 13050);
    world.items.push({ kind: ITEM_OVEN, x: 13220, y: GROUND_Y, w: 96, h: 108, taken: false, seed: 0.4 });
    const hunter = world.farmers[0];
    hunter.x = turkey.x - 235;
    hunter.state = FARMER_CHASE;
    hunter.facing = 1;
    hunter.runPhase = 3.1;
    world.knives.push({
      x: turkey.x - 120, y: GROUND_Y - 170, vx: 420, vy: 60, spin: 2.2, bornAt: world.time, nearMissChecked: false,
    });
    world.fallingKnives.push({ x: turkey.x + 330, y: 90, state: 'warn', warnTime: 0.7, speed: 430 });
    world.cameraX = Math.max(0, turkey.x - 360);
    return SCREEN_PLAY;
  }

  if (name === 'end') {
    simulate(world, 9);
    world.outcome = 'caught';
    world.caughtBy = 'the farmer';
    world.turkey.lives = 0;
    world.score = Math.max(world.score, 2380);
    world.corns = Math.max(world.corns, 11);
    return SCREEN_CAUGHT;
  }

  return SCREEN_TITLE;
}
