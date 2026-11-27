// The farmer's brain. One farmer starts the hunt; a second, the farmer's
// brother, joins in the Kitchen and tries to cut the turkey off from ahead.
// Each farmer is a small state machine:
//
//   CHASE   — he can see the turkey: run straight at it, throw knives in the
//             later zones, grab when close enough.
//   SEARCH  — he lost the trail: hurry to the last place he saw the turkey,
//             look left, look right, then sweep the ground nearby.
//   FLANK   — (brother only) run ahead of the turkey's line and wait in
//             ambush near the gate side, then lunge when it comes close.
//   STUNNED — after a grab or a missed lunge: a breather while the turkey
//             gets a head start. This is what keeps the game fair.
//
// Sight is the heart of it: a turkey crouched inside cover (a hay bale, a
// crate stack, a pumpkin patch) is invisible beyond arm's reach, so hiding
// genuinely breaks a chase — but sprinting, jumping or standing in the open
// gives the game away at once.

import { FARMER, GROUND_Y, TURKEY, ZONES } from './config.js';

/** Farmer behaviour states, drawn as the mark over the farmer's head. */
export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';
export const FARMER_FLANK = 'flank';
export const FARMER_STUNNED = 'stunned';

/** Create one farmer. `role` is 'hunter' (chases from behind) or 'brother' (flanks from ahead). */
export function createFarmer(x, role) {
  return {
    role,
    x,
    y: GROUND_Y,
    width: FARMER.width,
    height: FARMER.height,
    facing: -1,
    state: FARMER_CHASE,
    stateTime: 0,
    unseenTime: 0,
    lastSeenX: x,
    searchTargetX: x,
    lookDirection: 1,
    throwCooldown: 2 + Math.random() * 2,
    runPhase: Math.random() * 6,
    speedScale: 1,
    ambushReady: false,
  };
}

/** The zone record for a world x, used for the farmer's difficulty scaling. */
export function zoneAt(x) {
  for (const zone of ZONES) if (x >= zone.from && x < zone.to) return zone;
  return ZONES[ZONES.length - 1];
}

/**
 * Can this farmer see the turkey right now? Hiding only works crouched inside
 * cover, and never at arm's reach; a jumping or sprinting turkey always shows.
 */
export function farmerCanSee(farmer, turkey, coverAtTurkey) {
  const dx = Math.abs(turkey.x - farmer.x);
  if (dx > FARMER.sightRange) return false;
  if (dx <= FARMER.closeRange) return true;
  const hidden = turkey.hiding && coverAtTurkey;
  if (!hidden) return true;
  return false;
}

/** Move a farmer horizontally toward a target x at a speed; returns the distance actually moved. */
function moveToward(farmer, targetX, speed, dt) {
  const dx = targetX - farmer.x;
  const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
  farmer.x += step;
  if (dx !== 0) farmer.facing = Math.sign(dx);
  farmer.runPhase += Math.abs(step) * 0.055;
  return step;
}

/**
 * Advance one farmer by dt seconds. `world` supplies the turkey, the cover
 * lookup and the knife-throwing hook; events are pushed onto world.events
 * ('grab', 'throw', 'alarm', 'spotted') for the sound and score code.
 */
export function stepFarmer(farmer, world, dt) {
  const { turkey } = world;
  const zone = zoneAt(turkey.x);
  farmer.stateTime += dt;

  // A stunned farmer does nothing at all until his breather runs out — in
  // particular, spotting the turkey must not snap him out of it.
  if (farmer.state === FARMER_STUNNED) {
    if (farmer.stateTime >= 1.5) {
      farmer.state = farmer.role === 'brother' ? FARMER_FLANK : FARMER_CHASE;
      farmer.stateTime = 0;
      farmer.ambushReady = false;
      farmer.unseenTime = 0;
    }
    return farmer;
  }

  const sees = farmerCanSee(farmer, turkey, world.turkeyInCover);
  if (sees) {
    if (farmer.state !== FARMER_CHASE) world.events.push({ type: 'spotted', farmer });
    farmer.state = FARMER_CHASE;
    farmer.unseenTime = 0;
    farmer.lastSeenX = turkey.x;
  } else if (farmer.state === FARMER_CHASE) {
    farmer.unseenTime += dt;
    if (farmer.unseenTime >= FARMER.loseSightSeconds) {
      farmer.state = FARMER_SEARCH;
      farmer.stateTime = 0;
      farmer.searchTargetX = farmer.lastSeenX;
      world.events.push({ type: 'lost', farmer });
    }
  }

  const chaseSpeed = FARMER.baseSpeed * zone.farmerSpeed * farmer.speedScale;

  switch (farmer.state) {
    case FARMER_CHASE: {
      // While he can see her he runs at her; once she breaks his eye-line he
      // can only hurry to the last place he saw her — that is what hiding is for.
      moveToward(farmer, sees ? turkey.x : farmer.lastSeenX, chaseSpeed, dt);
      // Thrown carving knives: only where the rules allow them, and never
      // while the turkey is hidden (he throws at what he can see).
      farmer.throwCooldown -= dt * zone.knifeRate;
      if (zone.knifeRate > 0 && farmer.throwCooldown <= 0 && Math.abs(turkey.x - farmer.x) > 180) {
        farmer.throwCooldown = FARMER.knifeThrowSeconds * (0.75 + Math.random() * 0.5);
        world.events.push({ type: 'throw', farmer });
      }
      break;
    }
    case FARMER_SEARCH: {
      // The road only runs one way: if she is long gone, he follows the noise
      // toward the gate until the trail is warm again. Hiding still beats him
      // at close range — he has to actually spot her (farmerCanSee above).
      if (Math.abs(turkey.x - farmer.x) > 1500) farmer.searchTargetX = turkey.x;
      const arrived = Math.abs(farmer.x - farmer.searchTargetX) < 12;
      if (!arrived) {
        moveToward(farmer, farmer.searchTargetX, chaseSpeed * 0.92, dt);
      } else {
        // Look one way, then the other; then pick a new spot near the trail.
        farmer.facing = farmer.stateTime % 1.4 < 0.7 ? -1 : 1;
        if (farmer.stateTime > FARMER.searchSeconds) {
          farmer.searchTargetX = farmer.lastSeenX + (Math.random() - 0.5) * 700;
          farmer.stateTime = 0;
        }
      }
      break;
    }
    case FARMER_FLANK: {
      // The brother stations himself ahead of the turkey and waits; only once
      // he is properly set does he lunge when she comes close. After a grab
      // he has to set himself again — no camping on the spot of the catch.
      const ambushX = turkey.x + 620;
      if (!farmer.ambushReady) {
        if (Math.abs(farmer.x - ambushX) > 34) moveToward(farmer, ambushX, chaseSpeed * 1.06, dt);
        else farmer.ambushReady = true;
      } else {
        farmer.facing = -1;
        if (farmer.x - turkey.x < 430) { farmer.state = FARMER_CHASE; farmer.stateTime = 0; farmer.ambushReady = false; }
      }
      // If she slipped past him while he was setting up, he gives chase like his brother.
      if (turkey.x - farmer.x > 60) { farmer.state = FARMER_CHASE; farmer.stateTime = 0; farmer.ambushReady = false; }
      break;
    }
    case FARMER_STUNNED: {
      // Handled by the early return above; a stunned farmer never reaches here.
      break;
    }
    default:
      break;
  }

  // The grab: close enough, on the ground, and the turkey's grace has run out.
  // He can only grab what he can see — or what he literally bumps into.
  const dxToTurkey = Math.abs(turkey.x - farmer.x);
  const reach = dxToTurkey < FARMER.catchDistance
    && Math.abs(turkey.y - farmer.y) < 84
    && farmer.state !== FARMER_STUNNED
    && (sees || dxToTurkey < 26);
  if (reach && world.turkeyGrace <= 0) {
    world.events.push({ type: 'grab', farmer });
    farmer.state = FARMER_STUNNED;
    farmer.stateTime = 0;
  }
  return farmer;
}
