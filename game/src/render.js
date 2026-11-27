// Turkey Run's drawing: every sprite is hand-drawn canvas paths in one autumn
// palette — no image files. render.js draws the world (three zone backdrops,
// items, the turkey, the farmers, knives and particles), the HUD, and the
// title and ending screens. It never changes the world; main.js hands it a
// view object and it paints one frame.

import { FALLING_KNIFE, FIELD, GATE_X, GROUND_Y, KNIFE, PALETTE, PX_PER_METRE, TURKEY, ZONES } from './config.js';
import { FARMER_CHASE, FARMER_SEARCH, FARMER_STUNNED } from './ai.js';
import {
  ITEM_CORN, ITEM_CRATE, ITEM_FENCE, ITEM_HAY, ITEM_MUD, ITEM_OVEN, ITEM_PIE, ITEM_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

/** Clickable rectangles, in canvas coordinates, shared by the draw code and main.js. */
export const BUTTONS = {
  start: { x: 490, y: 560, w: 300, h: 64, label: 'START THE RUN' },
  restart: { x: 490, y: 566, w: 300, h: 64, label: 'RUN AGAIN' },
  mute: { x: 1216, y: 14, w: 50, h: 44, label: '' },
};

/** True when a canvas point falls inside a button rectangle. */
export function pointInButton(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

/** The zone record for a world x (render-side copy of the world's lookup). */
function zoneAtX(x) {
  for (const zone of ZONES) if (x >= zone.from && x < zone.to) return zone;
  return ZONES[ZONES.length - 1];
}

/** Filled rounded rectangle path. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Bold serif text with a dark outline, centred at (x, y). */
function bannerText(ctx, text, x, y, size, fill = PALETTE.cream) {
  ctx.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(46,22,4,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Left-aligned label text with a soft shadow, for HUD panels. */
function labelText(ctx, text, x, y, size, fill = PALETTE.cream, align = 'left') {
  ctx.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

// ---------------------------------------------------------------- backdrops

/** Sky, sun and far hills for the zone at cameraX. Kitchen (zone 3) is an interior. */
function drawBackdrop(ctx, cameraX, time, zoneOverride = null) {
  const zone = zoneOverride ?? zoneAtX(cameraX + 400);
  const zoneIndex = ZONES.indexOf(zone);
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, zone.sky[0]);
  grad.addColorStop(1, zone.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  if (zoneIndex === 2) {
    drawKitchenInterior(ctx, cameraX, time);
  } else {
    // Low autumn sun and drifting clouds.
    ctx.fillStyle = 'rgba(255,236,170,0.95)';
    ctx.beginPath(); ctx.arc(1080, 118, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,236,170,0.35)';
    ctx.beginPath(); ctx.arc(1080, 118, 84, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,214,0.75)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 430 + time * 6) % 1500) - 120;
      const cy = 70 + (i % 3) * 44;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 52, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far tree line, scrolling at a third of the world's speed.
    ctx.fillStyle = zoneIndex === 0 ? 'rgba(146,74,32,0.55)' : 'rgba(96,36,20,0.6)';
    const off = (cameraX * 0.3) % 260;
    for (let x = -260 - off; x < FIELD.width + 260; x += 260) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 150);
      ctx.quadraticCurveTo(x + 130, GROUND_Y - 300, x + 260, GROUND_Y - 150);
      ctx.closePath();
      ctx.fill();
    }
    if (zoneIndex === 0) drawBarn(ctx, cameraX);
    else drawFarmhouse(ctx, cameraX);
  }

  // Ground: soil band with a grass fringe and scrolling texture strokes.
  ctx.fillStyle = zoneIndex === 2 ? '#4a2413' : '#7a4a1e';
  ctx.fillRect(0, GROUND_Y, FIELD.width, FIELD.height - GROUND_Y);
  ctx.fillStyle = zoneIndex === 2 ? '#5d2f18' : '#96602a';
  ctx.fillRect(0, GROUND_Y, FIELD.width, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  const goff = cameraX % 90;
  for (let x = -90 - goff; x < FIELD.width + 90; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 34 + ((x * 7) % 40));
    ctx.lineTo(x + 34, GROUND_Y + 34 + ((x * 7) % 40));
    ctx.stroke();
  }
}

/** The home barn, a mid-distance silhouette in the Barnyard. */
function drawBarn(ctx, cameraX) {
  const x = 300 - cameraX * 0.55;
  if (x < -420 || x > FIELD.width + 100) return;
  const base = GROUND_Y - 128;
  ctx.fillStyle = '#8e2f22';
  ctx.fillRect(x, base, 300, 128);
  ctx.fillStyle = '#6e2115';
  ctx.beginPath();
  ctx.moveTo(x - 18, base); ctx.lineTo(x + 150, base - 92); ctx.lineTo(x + 318, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7e3b0';
  ctx.fillRect(x + 118, base + 44, 64, 84);
  ctx.strokeStyle = '#5f3a17';
  ctx.lineWidth = 5;
  ctx.strokeRect(x + 118, base + 44, 64, 84);
  ctx.beginPath(); ctx.moveTo(x + 118, base + 44); ctx.lineTo(x + 182, base + 128); ctx.moveTo(x + 182, base + 44); ctx.lineTo(x + 118, base + 128); ctx.stroke();
  ctx.fillStyle = '#f7e3b0';
  ctx.fillRect(x + 36, base + 18, 40, 34);
  ctx.fillRect(x + 224, base + 18, 40, 34);
}

/** The farmhouse with its smoking chimney, backdrop of the Kitchen Yard. */
function drawFarmhouse(ctx, cameraX) {
  const x = 8200 - cameraX * 0.55;
  if (x < -460 || x > FIELD.width + 100) return;
  const base = GROUND_Y - 150;
  ctx.fillStyle = '#e8d9b8';
  ctx.fillRect(x, base, 330, 150);
  ctx.fillStyle = '#7a3b1e';
  ctx.beginPath();
  ctx.moveTo(x - 20, base); ctx.lineTo(x + 165, base - 96); ctx.lineTo(x + 350, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(x + 248, base - 118, 34, 74);
  ctx.fillStyle = 'rgba(240,240,240,0.5)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x + 265 + i * 9, base - 138 - i * 22, 13 + i * 5, 9 + i * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(x + 42, base + 52, 52, 52);
  ctx.fillRect(x + 226, base + 52, 52, 52);
  ctx.strokeStyle = '#5f3a17';
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 42, base + 52, 52, 52);
  ctx.strokeRect(x + 226, base + 52, 52, 52);
  ctx.fillStyle = '#5f3a17';
  ctx.fillRect(x + 138, base + 62, 54, 88);
}

/** Inside the Kitchen: warm wall, a window, hanging pans and a long counter. */
function drawKitchenInterior(ctx, cameraX, time) {
  ctx.fillStyle = 'rgba(30,10,4,0.25)';
  ctx.fillRect(0, 0, FIELD.width, GROUND_Y);
  // Window with dusk light.
  const wx = 200 - (cameraX * 0.2) % 900;
  ctx.fillStyle = '#f7b733';
  ctx.fillRect(wx, 84, 150, 170);
  ctx.strokeStyle = '#2e1a06';
  ctx.lineWidth = 8;
  ctx.strokeRect(wx, 84, 150, 170);
  ctx.beginPath(); ctx.moveTo(wx + 75, 84); ctx.lineTo(wx + 75, 254); ctx.moveTo(wx, 169); ctx.lineTo(wx + 150, 169); ctx.stroke();
  // Hanging pans and utensils along the wall.
  const off = cameraX % 300;
  for (let x = -300 - off; x < FIELD.width + 300; x += 300) {
    ctx.strokeStyle = 'rgba(20,8,2,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 60, 60); ctx.lineTo(x + 60, 104); ctx.stroke();
    ctx.fillStyle = 'rgba(24,10,4,0.85)';
    ctx.beginPath(); ctx.arc(x + 60, 132, 30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 170, 60); ctx.lineTo(x + 170, 96); ctx.stroke();
    ctx.save();
    ctx.translate(x + 170, 118);
    ctx.rotate(Math.sin(time * 1.4 + x) * 0.08);
    ctx.fillRect(-5, 0, 10, 62);
    ctx.beginPath(); ctx.ellipse(0, 84, 17, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // The long counter the turkey runs along.
  ctx.fillStyle = '#6b3a1c';
  ctx.fillRect(0, GROUND_Y - 26, FIELD.width, 26);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(0, GROUND_Y - 26, FIELD.width, 7);
}

// --------------------------------------------------------------------- items

/** Draw one world item at its screen position. */
function drawItem(ctx, item, sx, time) {
  const base = GROUND_Y;
  switch (item.kind) {
    case ITEM_FENCE: {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(sx, base - 50, 12, 50);
      ctx.fillRect(sx + item.w - 12, base - 50, 12, 50);
      ctx.fillStyle = '#a06a33';
      ctx.fillRect(sx - 8, base - 44, item.w + 16, 12);
      ctx.fillRect(sx - 8, base - 20, item.w + 16, 12);
      break;
    }
    case ITEM_OVEN: {
      const flicker = 0.75 + Math.sin(time * 11 + item.x) * 0.25;
      ctx.fillStyle = '#2f2a2e';
      roundRect(ctx, sx, base - 108, item.w, 108, 8); ctx.fill();
      ctx.fillStyle = '#17141a';
      roundRect(ctx, sx + 12, base - 84, item.w - 24, 58, 6); ctx.fill();
      ctx.fillStyle = `rgba(255,${Math.floor(110 * flicker)},30,${0.85 * flicker})`;
      roundRect(ctx, sx + 20, base - 76, item.w - 40, 42, 4); ctx.fill();
      ctx.fillStyle = '#0d0b10';
      ctx.fillRect(sx + item.w / 2 - 9, base - 132, 18, 26);
      ctx.fillStyle = 'rgba(200,200,200,0.5)';
      ctx.beginPath(); ctx.ellipse(sx + item.w / 2 + 6, base - 148, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd873';
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(sx + 18 + i * 30, base - 96, 3.4, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case ITEM_HAY: {
      ctx.fillStyle = PALETTE.hay;
      ctx.beginPath(); ctx.ellipse(sx + item.w / 2, base - 30, item.w / 2, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c1912a';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.ellipse(sx + item.w / 2, base - 30, Math.abs(i) * 11 + 8, 30 - Math.abs(i) * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#d9a92f';
      for (let i = 0; i < 6; i += 1) {
        const hx = sx + 8 + ((item.seed * 97 + i * 19) % (item.w - 16));
        ctx.beginPath(); ctx.moveTo(hx, base - 2); ctx.lineTo(hx + 7, base - 14); ctx.stroke();
      }
      break;
    }
    case ITEM_CRATE: {
      ctx.fillStyle = '#9c6b32';
      ctx.fillRect(sx, base - 58, 62, 58);
      ctx.fillRect(sx + 30, base - 92, 62, 58);
      ctx.strokeStyle = '#6e4517';
      ctx.lineWidth = 4;
      ctx.strokeRect(sx + 2, base - 56, 58, 54);
      ctx.strokeRect(sx + 32, base - 90, 58, 54);
      ctx.beginPath();
      ctx.moveTo(sx + 2, base - 56); ctx.lineTo(sx + 60, base - 2);
      ctx.moveTo(sx + 32, base - 90); ctx.lineTo(sx + 90, base - 36);
      ctx.stroke();
      break;
    }
    case ITEM_PUMPKIN: {
      for (let i = 0; i < 4; i += 1) {
        const px = sx + 16 + i * 28;
        const r = 15 + ((item.seed * 31 + i * 7) % 6);
        ctx.fillStyle = i % 2 ? '#d96f1e' : PALETTE.pumpkin;
        ctx.beginPath(); ctx.ellipse(px, base - r + 6, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a6b2a';
        ctx.fillRect(px - 2, base - r * 1.6 + 4, 4, 8);
      }
      ctx.strokeStyle = '#4a6b2a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, base - 4); ctx.quadraticCurveTo(sx + item.w / 2, base - 20, sx + item.w, base - 4); ctx.stroke();
      break;
    }
    case ITEM_CORN: {
      if (item.taken) break;
      const bob = Math.sin(time * 3 + item.x) * 3;
      ctx.save();
      ctx.translate(sx + item.w / 2, base - 44 + bob);
      ctx.rotate(0.5);
      ctx.fillStyle = '#f2c230';
      roundRect(ctx, -8, -18, 16, 36, 8); ctx.fill();
      ctx.fillStyle = '#d9a92f';
      for (let r = -12; r <= 12; r += 8) for (let c = -4; c <= 4; c += 8) { ctx.beginPath(); ctx.arc(c, r, 1.8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#5d8a35';
      ctx.beginPath(); ctx.ellipse(-9, 10, 5, 13, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9, 10, 5, 13, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case ITEM_PIE: {
      if (item.taken) break;
      const bob = Math.sin(time * 3 + item.x) * 3;
      ctx.fillStyle = '#7a4a1e';
      ctx.fillRect(sx + 4, base - 14, item.w - 8, 14);
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath(); ctx.ellipse(sx + item.w / 2, base - 18 + bob * 0.4, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c96a26';
      ctx.beginPath(); ctx.ellipse(sx + item.w / 2, base - 21 + bob * 0.4, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a34d16';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(sx + item.w / 2 + i * 9 - 6, base - 23 + bob * 0.4); ctx.lineTo(sx + item.w / 2 + i * 9 + 6, base - 19 + bob * 0.4); ctx.stroke();
      }
      break;
    }
    case ITEM_MUD: {
      ctx.fillStyle = 'rgba(66,38,16,0.9)';
      ctx.beginPath(); ctx.ellipse(sx + item.w / 2, base + 4, item.w / 2, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,80,40,0.7)';
      ctx.beginPath(); ctx.ellipse(sx + item.w / 3, base + 2, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default:
      break;
  }
}

/** The forest gate at the end of the road, and the trees of freedom beyond it. */
function drawGate(ctx, cameraX, time) {
  const sx = GATE_X - cameraX;
  if (sx < -500 || sx > FIELD.width + 600) return;
  // Forest beyond.
  for (let i = 0; i < 6; i += 1) {
    const tx = sx + 150 + i * 86;
    ctx.fillStyle = '#3d5a1e';
    ctx.beginPath();
    ctx.moveTo(tx, GROUND_Y - 210);
    ctx.lineTo(tx + 42, GROUND_Y - 40);
    ctx.lineTo(tx - 42, GROUND_Y - 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5f3a17';
    ctx.fillRect(tx - 6, GROUND_Y - 44, 12, 44);
  }
  // Wooden arch with a carved sign.
  ctx.fillStyle = PALETTE.bark;
  ctx.fillRect(sx - 12, GROUND_Y - 238, 18, 238);
  ctx.fillRect(sx + 96, GROUND_Y - 238, 18, 238);
  ctx.fillRect(sx - 26, GROUND_Y - 262, 168, 30);
  ctx.fillStyle = '#7a4a1e';
  roundRect(ctx, sx - 14, GROUND_Y - 258, 144, 22, 5); ctx.fill();
  bannerText(ctx, 'FREEDOM', sx + 51, GROUND_Y - 247, 17, PALETTE.paper);
  const sway = Math.sin(time * 2) * 3;
  ctx.fillStyle = PALETTE.leafRed;
  ctx.beginPath(); ctx.ellipse(sx - 3 + sway, GROUND_Y - 226, 12, 7, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.leafGold;
  ctx.beginPath(); ctx.ellipse(sx + 105 - sway, GROUND_Y - 226, 12, 7, -0.4, 0, Math.PI * 2); ctx.fill();
}

// ------------------------------------------------------------------- actors

/** The turkey herself: tail fan, plump body, long neck, wattle and busy legs. */
export function drawTurkey(ctx, sx, turkey, time, opts = {}) {
  const feetY = turkey.y;
  const crouch = turkey.crouching ? 13 : 0;
  const bob = turkey.onGround && !turkey.crouching ? Math.abs(Math.sin(turkey.runPhase)) * 4 : 0;
  const bodyY = feetY - 40 - bob + crouch;
  const facing = opts.facing ?? turkey.facing;
  ctx.save();
  ctx.translate(sx, 0);
  ctx.scale(facing, 1);

  // Legs: two orange sticks trading places with the run cycle.
  ctx.strokeStyle = '#e07b24';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const legSwing = turkey.onGround ? Math.sin(turkey.runPhase) * 13 : 8;
  if (!turkey.crouching) {
    ctx.beginPath(); ctx.moveTo(-4, feetY - 14); ctx.lineTo(-4 + legSwing, feetY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, feetY - 14); ctx.lineTo(8 - legSwing, feetY); ctx.stroke();
  }

  // Tail fan: five feathers fanned behind, tipped in cream.
  const fanSpread = turkey.crouching ? 0.5 : 1;
  for (let i = 0; i < 5; i += 1) {
    const angle = (-0.95 + i * 0.34) * fanSpread;
    ctx.save();
    ctx.translate(-24, bodyY + 2);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 ? PALETTE.featherBrown : PALETTE.featherDark;
    ctx.beginPath(); ctx.ellipse(-24, 0, 27, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath(); ctx.ellipse(-44, 0, 8, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Plump body.
  const grad = ctx.createLinearGradient(0, bodyY - 26, 0, bodyY + 24);
  grad.addColorStop(0, '#a06a33');
  grad.addColorStop(1, PALETTE.featherDark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, bodyY, 37, 25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,214,0.5)';
  ctx.beginPath(); ctx.ellipse(6, bodyY + 9, 22, 12, 0, 0, Math.PI * 2); ctx.fill();

  // Wing: flaps while airborne, folds while running, droops while hiding.
  const wingAngle = !turkey.onGround ? Math.sin(time * 26) * 0.7 - 0.4 : turkey.crouching ? 0.35 : Math.sin(turkey.runPhase) * 0.12;
  ctx.save();
  ctx.translate(-2, bodyY - 2);
  ctx.rotate(wingAngle);
  ctx.fillStyle = PALETTE.featherBrown;
  ctx.beginPath(); ctx.ellipse(2, 8, 21, 11, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Neck and head, held high — unless hiding, when she ducks right down.
  const headX = 34;
  const headY = bodyY - (turkey.crouching ? 8 : 27);
  ctx.strokeStyle = '#7a4a63';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(22, bodyY - 8); ctx.quadraticCurveTo(32, bodyY - 18, headX, headY + 6); ctx.stroke();
  ctx.fillStyle = '#8a5a74';
  ctx.beginPath(); ctx.arc(headX, headY, 13.5, 0, Math.PI * 2); ctx.fill();
  // Snood and wattle, proudly red.
  ctx.fillStyle = PALETTE.cranberry;
  ctx.beginPath(); ctx.ellipse(headX + 8, headY + 8, 4.6, 9, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX + 3, headY - 12, 3.4, 6.4, 0.4, 0, Math.PI * 2); ctx.fill();
  // Beak.
  ctx.fillStyle = PALETTE.leafGold;
  ctx.beginPath();
  ctx.moveTo(headX + 11, headY - 3);
  ctx.lineTo(headX + 25, headY + 1);
  ctx.lineTo(headX + 11, headY + 5);
  ctx.closePath(); ctx.fill();
  // Eye: wide with worry, or a dizzy spiral when caught (opts.dizzy).
  if (opts.dizzy) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.4) {
      const r = 1 + a * 0.75;
      const px = headX + 4 + Math.cos(a) * r;
      const py = headY - 3 + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(headX + 4, headY - 3, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath(); ctx.arc(headX + 6, headY - 3, 2.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** One farmer: overalls, boots, swinging arms and the mark of his current thought. */
export function drawFarmer(ctx, sx, farmer, time) {
  const feetY = farmer.y;
  const isBrother = farmer.role === 'brother';
  const stunned = farmer.state === FARMER_STUNNED;
  const running = farmer.state === FARMER_CHASE || (farmer.state === 'search' && Math.abs(farmer.runPhase % 1) >= 0);
  const swing = running && !stunned ? Math.sin(farmer.runPhase * 2.2) * 15 : 0;
  const bob = running && !stunned ? Math.abs(Math.sin(farmer.runPhase * 2.2)) * 4 : 0;
  const hipY = feetY - 56 - bob;
  ctx.save();
  ctx.translate(sx, 0);
  ctx.scale(farmer.facing, 1);

  // Legs and boots.
  ctx.strokeStyle = PALETTE.farmerDenim;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(swing, feetY - 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(-swing, feetY - 12); ctx.stroke();
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(swing - 4, feetY - 12, 17, 9);
  ctx.fillRect(-swing - 13, feetY - 12, 17, 9);

  // Torso: shirt under denim overalls.
  ctx.fillStyle = isBrother ? '#4a6b2a' : PALETTE.farmerShirt;
  roundRect(ctx, -17, hipY - 48, 34, 52, 7); ctx.fill();
  ctx.fillStyle = PALETTE.farmerDenim;
  ctx.fillRect(-13, hipY - 26, 26, 30);
  ctx.fillRect(-13, hipY - 44, 6, 20);
  ctx.fillRect(7, hipY - 44, 6, 20);

  // Arms: the front one pumps as he runs; while chasing it reaches for the turkey.
  ctx.strokeStyle = isBrother ? '#4a6b2a' : PALETTE.farmerShirt;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(10, hipY - 40); ctx.lineTo(10 + (farmer.state === FARMER_CHASE ? 24 : swing * 0.7), hipY - 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10, hipY - 40); ctx.lineTo(-10 - swing * 0.7, hipY - 12); ctx.stroke();
  // A carving knife rides in the reaching hand while he hunts.
  if (farmer.state === FARMER_CHASE) {
    ctx.save();
    ctx.translate(36, hipY - 12);
    ctx.rotate(0.5);
    ctx.fillStyle = '#d8dde2';
    ctx.fillRect(0, -3, 24, 6);
    ctx.fillStyle = '#5f3a17';
    ctx.fillRect(-9, -3.4, 9, 6.8);
    ctx.restore();
  }

  // Head, hat and a determined face.
  const headY = hipY - 66;
  ctx.fillStyle = '#e8b58a';
  ctx.beginPath(); ctx.arc(0, headY, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isBrother ? '#33526e' : PALETTE.hay;
  ctx.fillRect(-19, headY - 12, 38, 6);
  ctx.beginPath(); ctx.ellipse(0, headY - 15, 12, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath(); ctx.arc(5.5, headY - 1, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(2, headY - 7); ctx.lineTo(10, headY - 5.4); ctx.stroke(); // stern brow
  ctx.beginPath(); ctx.arc(6, headY + 7.4, 4.4, Math.PI * 1.15, Math.PI * 1.7); ctx.stroke(); // frown

  ctx.restore();

  // The thought over his head: ! hunting, ? searching, stars while stunned.
  if (farmer.state === FARMER_CHASE) bannerText(ctx, '!', sx + 8, feetY - 168 - bob, 40, '#ff5340');
  else if (farmer.state === FARMER_SEARCH) bannerText(ctx, '?', sx + 8, feetY - 168, 36, PALETTE.paper);
  else if (stunned) {
    ctx.fillStyle = PALETTE.leafGold;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 3 + i * 2.1;
      ctx.beginPath(); ctx.arc(sx + 8 + Math.cos(a) * 16, feetY - 162 + Math.sin(a) * 5, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  void time;
}

/** A thrown carving knife, spinning through the air. */
function drawThrownKnife(ctx, knife, cameraX) {
  const sx = knife.x - cameraX;
  if (sx < -60 || sx > FIELD.width + 60) return;
  ctx.save();
  ctx.translate(sx, knife.y);
  ctx.rotate(knife.spin);
  ctx.fillStyle = '#d8dde2';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(KNIFE.width, -1.4);
  ctx.lineTo(KNIFE.width, 1.4);
  ctx.lineTo(0, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5f3a17';
  ctx.fillRect(-13, -3.4, 13, 6.8);
  ctx.restore();
}

/** A falling knife and its telegraph: dashed line, target ring and warning mark. */
function drawFallingKnife(ctx, knife, cameraX, time) {
  const sx = knife.x - cameraX;
  if (sx < -40 || sx > FIELD.width + 40) return;
  if (knife.state === 'warn') {
    ctx.strokeStyle = 'rgba(255,60,40,0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(sx, 60); ctx.lineTo(sx, GROUND_Y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff5340';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(sx, GROUND_Y + 4, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
    bannerText(ctx, '!', sx, 96 + Math.sin(time * 10) * 3, 34, '#ff5340');
    return;
  }
  ctx.save();
  ctx.translate(sx, knife.y);
  ctx.fillStyle = '#d8dde2';
  ctx.beginPath();
  ctx.moveTo(-FALLING_KNIFE.width / 2, -FALLING_KNIFE.height);
  ctx.lineTo(FALLING_KNIFE.width / 2, -FALLING_KNIFE.height);
  ctx.lineTo(0, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5f3a17';
  ctx.fillRect(-4, -FALLING_KNIFE.height - 13, 8, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i += 1) {
    ctx.beginPath(); ctx.moveTo(-7, -FALLING_KNIFE.height - 8 - i * 16); ctx.lineTo(-7, -FALLING_KNIFE.height - 18 - i * 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -FALLING_KNIFE.height - 8 - i * 16); ctx.lineTo(7, -FALLING_KNIFE.height - 18 - i * 16); ctx.stroke();
  }
  ctx.restore();
}

/** Feathers and sparks. */
function drawParticles(ctx, particles, cameraX) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.ellipse(p.x - cameraX, p.y, p.size, p.size * 0.62, p.x * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------- HUD

/** A feather icon for the lives row. */
function drawFeather(ctx, x, y, lost) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.globalAlpha = lost ? 0.25 : 1;
  ctx.fillStyle = lost ? '#777' : PALETTE.featherBrown;
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lost ? '#999' : PALETTE.cream;
  ctx.beginPath(); ctx.ellipse(0, -11, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** The speaker icon in the mute button; a cross appears when muted. */
function drawMuteIcon(ctx, muted) {
  const { x, y, w, h } = BUTTONS.mute;
  ctx.fillStyle = 'rgba(30,15,3,0.55)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(x + 13, y + 18);
  ctx.lineTo(x + 20, y + 18);
  ctx.lineTo(x + 27, y + 11);
  ctx.lineTo(x + 27, y + 33);
  ctx.lineTo(x + 20, y + 26);
  ctx.lineTo(x + 13, y + 26);
  ctx.closePath(); ctx.fill();
  if (muted) {
    ctx.strokeStyle = '#ff5340';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x + 31, y + 15); ctx.lineTo(x + 41, y + 29); ctx.moveTo(x + 41, y + 15); ctx.lineTo(x + 31, y + 29); ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 30, y + 22, 6, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 30, y + 22, 10.5, -0.9, 0.9); ctx.stroke();
  }
}

/** Everything overlaid on the playfield: score, progress, feathers, stamina, alerts. */
function drawHud(ctx, world, view) {
  const turkey = world.turkey;
  // Score panel.
  ctx.fillStyle = 'rgba(30,15,3,0.55)';
  roundRect(ctx, 14, 14, 252, 86, 10); ctx.fill();
  labelText(ctx, `SCORE ${world.score}`, 28, 40, 27);
  const metres = Math.max(0, Math.floor(turkey.x / PX_PER_METRE));
  labelText(ctx, `${metres} m  ·  corn ${world.corns}`, 28, 74, 19, PALETTE.paper);

  // Progress: the three zones and the gate, with a turkey marker.
  const barX = 300; const barY = 22; const barW = 620; const barH = 20;
  const zoneColours = ['#c97b2d', '#b3402a', '#5d2f18'];
  for (let i = 0; i < ZONES.length; i += 1) {
    const zx = barX + (ZONES[i].from / GATE_X) * barW;
    const zw = ((ZONES[i].to - ZONES[i].from) / GATE_X) * barW;
    ctx.fillStyle = zoneColours[i];
    ctx.fillRect(zx, barY, zw, barH);
  }
  ctx.strokeStyle = 'rgba(20,10,2,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barW, barH);
  const tx = barX + Math.min(1, turkey.x / GATE_X) * barW;
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(tx, barY - 7); ctx.lineTo(tx + 7, barY + 2); ctx.lineTo(tx - 7, barY + 2);
  ctx.closePath(); ctx.fill();
  labelText(ctx, 'FOREST GATE', barX + barW, barY + 34, 14, PALETTE.paper, 'right');
  labelText(ctx, zoneAtX(turkey.x).name.toUpperCase(), barX, barY + 34, 14, PALETTE.paper, 'left');

  // Feathers (lives) and the mute button.
  for (let i = 0; i < 3; i += 1) drawFeather(ctx, 1130 - i * 44, 38, i >= turkey.lives);
  drawMuteIcon(ctx, view.muted);

  // Stamina bar, bottom left.
  ctx.fillStyle = 'rgba(30,15,3,0.55)';
  roundRect(ctx, 14, FIELD.height - 44, 236, 30, 8); ctx.fill();
  ctx.fillStyle = turkey.stamina > 25 ? '#7fae3f' : '#d94f30';
  roundRect(ctx, 20, FIELD.height - 38, 224 * (turkey.stamina / TURKEY.maxStamina), 18, 5); ctx.fill();
  labelText(ctx, 'SPRINT', 262, FIELD.height - 29, 15, PALETTE.paper);

  // Hunt status chip: what the farmer thinks of you right now.
  const anyChase = world.farmers.some((f) => f.state === FARMER_CHASE);
  const chip = turkey.hiding ? 'HIDDEN IN COVER' : anyChase ? 'SPOTTED — RUN!' : 'UNSEEN';
  const chipColour = turkey.hiding ? '#7fae3f' : anyChase ? '#ff5340' : '#e8b93c';
  ctx.fillStyle = 'rgba(30,15,3,0.55)';
  roundRect(ctx, 540, 58, 200, 34, 9); ctx.fill();
  labelText(ctx, chip, 640, 76, 16.5, chipColour, 'center');

  // Zone banner.
  if (world.bannerTime > 0) {
    ctx.globalAlpha = Math.min(1, world.bannerTime);
    bannerText(ctx, world.banner, 640, 150, 44);
    ctx.globalAlpha = 1;
  }

  // Controls reminder, fading out after the first seconds of a run.
  if (world.time < 7) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (7 - world.time) / 2));
    labelText(ctx, '← → run · SPACE jump · ↓ hide in cover · SHIFT sprint', 640, FIELD.height - 26, 19, PALETTE.cream, 'center');
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------- screens

/** A pill button with a label. */
function drawButton(ctx, rect) {
  ctx.fillStyle = PALETTE.cranberry;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  roundRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 11); ctx.stroke();
  bannerText(ctx, rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 25, '#fff');
}

/** Dim the scene behind a panel. */
function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(24,10,2,${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

/** The title screen: the hero turkey, the lurking farmer, the feast she is fleeing. */
function drawTitle(ctx, view) {
  drawBackdrop(ctx, 0, view.time);
  // A laid table in the foreground sets the stakes.
  ctx.fillStyle = '#7a1f1f';
  ctx.fillRect(0, GROUND_Y + 40, FIELD.width, 68);
  ctx.fillStyle = '#932626';
  ctx.fillRect(0, GROUND_Y + 40, FIELD.width, 10);
  // Hero turkey, large, mid-stride at the left, clear of the parchment panel.
  // (Local y is pre-scale: her feet land on the ground line at y≈648.)
  ctx.save();
  ctx.translate(150, 174);
  ctx.scale(1.7, 1.7);
  drawTurkey(ctx, 0, { x: 0, y: 279, vy: 0, onGround: true, crouching: false, facing: 1, runPhase: view.time * 9, width: 74, height: 62 }, view.time);
  ctx.restore();
  // The farmer lurks at the right edge, knife in hand.
  ctx.save();
  ctx.translate(90, 6);
  drawFarmer(ctx, 1090, { x: 0, y: GROUND_Y, facing: -1, state: FARMER_CHASE, runPhase: view.time * 4, role: 'hunter' }, view.time);
  ctx.restore();

  dim(ctx, 0.18);
  bannerText(ctx, 'TURKEY RUN', 640, 128, 96, PALETTE.leafGold);
  bannerText(ctx, 'Escape the Feast!', 640, 208, 40, PALETTE.cream);
  bannerText(ctx, 'Thanksgiving is coming — and you are the main course.', 640, 268, 24, PALETTE.paper);

  // How to play, on a parchment panel.
  ctx.fillStyle = 'rgba(247,227,176,0.94)';
  roundRect(ctx, 330, 306, 620, 208, 14); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = [
    'RUN      ← →  or  A D      —  SHIFT to sprint (watch stamina)',
    'JUMP     SPACE  or  ↑     —  clear fences and ovens',
    'HIDE     ↓  in hay, crates or pumpkins — break his eye-line!',
    'SURVIVE  dodge thrown knives, falling blades and hot ovens',
    'ESCAPE   cross the Barnyard, the Kitchen Yard and the Kitchen',
    '              itself, and burst through the Forest Gate!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 362, 336 + i * 30));
  drawButton(ctx, BUTTONS.start);
  if (view.best > 0) bannerText(ctx, `Best score: ${view.best}`, 640, 668, 22, PALETTE.paper);
  drawMuteIcon(ctx, view.muted);
}

/** The caught ending: a platter, an apple, and a very smug farmer. */
function drawCaught(ctx, world, view) {
  drawBackdrop(ctx, Math.max(0, world.cameraX), view.time);
  dim(ctx, 0.45);
  bannerText(ctx, 'CAUGHT!', 640, 108, 84, '#ff5340');
  bannerText(ctx, `Done in by ${world.caughtBy || 'the farmer'}.`, 640, 176, 27, PALETTE.cream);
  // The platter.
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.ellipse(640, 468, 300, 62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8ecf0';
  ctx.beginPath(); ctx.ellipse(640, 458, 268, 50, 0, 0, Math.PI * 2); ctx.fill();
  // Garnish.
  ctx.fillStyle = '#4a6b2a';
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(640 + Math.cos(a) * 218, 458 + Math.sin(a) * 36, 17, 8, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PALETTE.pumpkin;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath(); ctx.arc(640 + (i - 2.5) * 74, 500 + (i % 2) * 10, 11, 0, Math.PI * 2); ctx.fill();
  }
  // The turkey, on her back on the platter, dizzy but defiant.
  ctx.save();
  ctx.translate(640, 446);
  ctx.scale(1.25, 1.25);
  ctx.rotate(-0.12);
  drawTurkey(ctx, 0, { x: 0, y: 0, vy: 0, onGround: true, crouching: false, facing: 1, runPhase: 0, width: 74, height: 62 }, view.time, { dizzy: true });
  ctx.restore();
  // The apple of defeat.
  ctx.fillStyle = '#c1272d';
  ctx.beginPath(); ctx.arc(706, 372, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a2c10';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(706, 360); ctx.quadraticCurveTo(710, 350, 716, 348); ctx.stroke();

  bannerText(ctx, `Score ${world.score}   ·   ${Math.floor(world.turkey.x / PX_PER_METRE)} m   ·   corn ${world.corns}`, 640, 560 - 22, 26, PALETTE.paper);
  drawButton(ctx, BUTTONS.restart);
  if (view.best > 0) bannerText(ctx, `Best score: ${view.best}`, 640, 668, 21, PALETTE.paper);
  drawMuteIcon(ctx, view.muted);
}

/** The escaped ending: sunrise in the forest, one very free turkey. */
function drawEscaped(ctx, world, view) {
  drawBackdrop(ctx, GATE_X - 500, view.time, ZONES[0]);
  drawGate(ctx, GATE_X - 500, view.time);
  dim(ctx, 0.12);
  bannerText(ctx, 'YOU ESCAPED!', 640, 112, 80, '#bfe38a');
  bannerText(ctx, 'Free as a bird — and this bird is not dinner.', 640, 180, 27, PALETTE.cream);
  // The turkey, wings raised in triumph just past the gate. (Local y is pre-scale.)
  ctx.save();
  ctx.translate(660, 6);
  ctx.scale(1.7, 1.7);
  drawTurkey(ctx, 0, { x: 0, y: 360, vy: 0, onGround: true, crouching: false, facing: 1, runPhase: 0, width: 74, height: 62 }, view.time);
  ctx.restore();
  // Falling celebration leaves.
  for (let i = 0; i < 14; i += 1) {
    const lx = (i * 173 + view.time * 26) % FIELD.width;
    const ly = (i * 97 + view.time * 44) % 460;
    ctx.fillStyle = i % 2 ? PALETTE.leafGold : PALETTE.leafRed;
    ctx.beginPath(); ctx.ellipse(lx, ly, 10, 5.6, view.time + i, 0, Math.PI * 2); ctx.fill();
  }
  bannerText(ctx, `Score ${world.score}   ·   corn ${world.corns}   ·   feathers left ${world.turkey.lives}`, 640, 538, 26, PALETTE.paper);
  drawButton(ctx, BUTTONS.restart);
  if (view.best > 0) bannerText(ctx, `Best score: ${view.best}`, 640, 668, 21, PALETTE.paper);
  drawMuteIcon(ctx, view.muted);
}

// ------------------------------------------------------------------ main draw

/** Visible world items, drawn back to front in a fixed order by kind. */
function drawWorld(ctx, world, time) {
  const cameraX = world.cameraX;
  drawBackdrop(ctx, cameraX, time);
  drawGate(ctx, cameraX, time);
  const visible = world.items.filter((item) => {
    const sx = item.x - cameraX;
    return sx > -220 && sx < FIELD.width + 220;
  });
  // Ground-level items first (mud, pumpkins), then solids and cover, then pickups.
  const order = [ITEM_MUD, ITEM_PUMPKIN, ITEM_FENCE, ITEM_OVEN, ITEM_HAY, ITEM_CRATE, ITEM_CORN, ITEM_PIE];
  for (const kind of order) {
    for (const item of visible) if (item.kind === kind) drawItem(ctx, item, item.x - cameraX, time);
  }
  for (const knife of world.fallingKnives) drawFallingKnife(ctx, knife, cameraX, time);
  for (const farmer of world.farmers) drawFarmer(ctx, farmer.x - cameraX, farmer, time);

  // The turkey blinks while her post-hurt grace runs down.
  const turkey = world.turkey;
  const blink = world.turkeyGrace > 0 && Math.floor(time * 14) % 2 === 0;
  if (!blink) drawTurkey(ctx, turkey.x - cameraX, turkey, time);
  // If she is hiding, her cover is drawn over her: only a tail tip shows.
  if (turkey.hiding) {
    for (const item of visible) {
      if ((item.kind === ITEM_HAY || item.kind === ITEM_CRATE || item.kind === ITEM_PUMPKIN)
        && turkey.x > item.x - 10 && turkey.x < item.x + item.w + 10) {
        ctx.globalAlpha = 0.96;
        drawItem(ctx, item, item.x - cameraX, time);
        ctx.globalAlpha = 1;
      }
    }
  }
  for (const knife of world.knives) drawThrownKnife(ctx, knife, cameraX);
  drawParticles(ctx, world.particles, cameraX);
}

/** Paint one frame. `view` = {screen, world, best, muted, time}. */
export function drawFrame(ctx, view) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (view.screen === SCREEN_TITLE) { drawTitle(ctx, view); return; }
  if (view.screen === SCREEN_CAUGHT) { drawCaught(ctx, view.world, view); return; }
  if (view.screen === SCREEN_ESCAPED) { drawEscaped(ctx, view.world, view); return; }
  drawWorld(ctx, view.world, view.time);
  drawHud(ctx, view.world, view);
}
