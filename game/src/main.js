// Turkey Run — the boot and the loop. Owns the screen state machine
// (title → play → caught/escaped), feeds player intents into the world in
// fixed steps, turns world events into sound, and paints every frame.
// With ?scene=title|play|chase|end it instead stages one reproducible scene
// (see shots.js) and holds it, which is how the screenshots are taken.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRng } from './random.js';
import {
  BUTTONS, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE, drawFrame, pointInButton,
} from './render.js';
import { stageScene } from './shots.js';
import { createWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const sceneName = params.get('scene');

/** Best score, kept in local storage where the browser allows it. */
function loadBest() {
  try { return Number(window.localStorage.getItem('turkeyRunBest') ?? 0) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem('turkeyRunBest', String(value)); } catch { /* private mode: play on */ }
}

let best = loadBest();
let screen = SCREEN_TITLE;
let world = createWorld(createRng((Math.random() * 1e9) | 0));
let paused = false;
let endTimer = null; // seconds to linger on the last frame before the ending screen
let prevJumpHeld = false;
let clickJump = false;

if (sceneName) {
  const seed = Number(params.get('seed') ?? 7) || 7;
  world = createWorld(createRng(seed));
  screen = stageScene(sceneName, world);
}

/** Announce a screen change to assistive technology (the line is never shown). */
function announce(text) { if (status) status.textContent = text; }

/** Start a fresh run and switch to the play screen. */
function startRun() {
  world = createWorld(createRng((Math.random() * 1e9) | 0));
  screen = SCREEN_PLAY;
  paused = false;
  endTimer = null;
  prevJumpHeld = false;
  audio.unlock();
  audio.startMusic();
  announce('The run begins. Reach the forest gate!');
}

/** Build the intent object the world consumes, from keys and clicks. */
function currentIntent() {
  const jumpHeld = input.isHeld('jump') || clickJump;
  const intent = {
    move: input.moveDirection(),
    jumpPressed: (jumpHeld && !prevJumpHeld),
    jumpHeld,
    hide: input.isHeld('hide'),
    sprint: input.isHeld('sprint'),
  };
  prevJumpHeld = jumpHeld;
  clickJump = false;
  return intent;
}

/** Play the sounds a batch of world events calls for. */
function playEventSounds(events) {
  for (const event of events) {
    switch (event.type) {
      case 'jump': audio.jump(); break;
      case 'pickup': if (event.kind === 'pie') audio.pie(); else audio.pickup(); break;
      case 'hurt': audio.hurt(); audio.gobble(); break;
      case 'throw': audio.knifeThrow(); break;
      case 'knifeFall': audio.knifeFall(); break;
      case 'spotted': audio.alarm(); break;
      case 'zone': audio.zone(); break;
      case 'brother': audio.alarm(); break;
      case 'caught': audio.stopMusic(); audio.caught(); break;
      case 'escaped': audio.stopMusic(); audio.escaped(); break;
      default: break;
    }
  }
}

/** Handle one click against the current screen's buttons. */
function handleClick(point) {
  audio.unlock();
  if (pointInButton(point, BUTTONS.mute)) { audio.toggleMute(); return; }
  if (screen === SCREEN_TITLE && pointInButton(point, BUTTONS.start)) { startRun(); return; }
  if ((screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) && pointInButton(point, BUTTONS.restart)) { startRun(); return; }
  if (screen === SCREEN_PLAY) clickJump = true; // a tap anywhere is a hop
}

/** Handle the discrete key presses (Enter, M, P) for the current screen. */
function handlePresses() {
  for (const code of input.consumePresses()) {
    if (code === 'KeyM') { audio.toggleMute(); continue; }
    if (code === 'KeyP' && screen === SCREEN_PLAY) { paused = !paused; continue; }
    if (code === 'Enter' || code === 'Space') {
      if (screen === SCREEN_TITLE) startRun();
      else if (screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) startRun();
    }
  }
}

let lastStamp = null;
let accumulator = 0;

/** One animation frame: advance the simulation, then paint. */
function frame(stamp) {
  requestAnimationFrame(frame);
  if (lastStamp === null) lastStamp = stamp;
  const elapsed = Math.min(0.1, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  const time = stamp / 1000;

  for (const point of input.consumeClicks()) handleClick(point);
  handlePresses();

  if (!sceneName && screen === SCREEN_PLAY && !paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, currentIntent(), STEP);
      accumulator -= STEP;
      if (world.outcome) break;
    }
    playEventSounds(world.events);
    world.events.length = 0;

    if (world.outcome && endTimer === null) {
      endTimer = 1.0;
      if (world.score > best) { best = world.score; saveBest(best); }
    }
    if (endTimer !== null) {
      endTimer -= elapsed;
      if (endTimer <= 0) {
        screen = world.outcome === 'escaped' ? SCREEN_ESCAPED : SCREEN_CAUGHT;
        announce(screen === SCREEN_ESCAPED ? 'You escaped!' : 'Caught! The run is over.');
        endTimer = null;
      }
    }
  }

  drawFrame(ctx, { screen, world, best, muted: audio.muted, time });
  if (paused && screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(24,10,2,0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "bold 54px Georgia, 'Times New Roman', serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
  }
}

requestAnimationFrame(frame);
