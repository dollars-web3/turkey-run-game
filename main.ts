// Turkey Run — hand-in program for the turkey-run-game-01 bounty (Node 22,
// standard library only).
//
// The game itself lives in game/: plain static files a desktop browser loads
// fully offline (game/index.html and its ES modules — no library, no network
// request). This program delivers it: it copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there
// with the vendored make.fun library (vendor/makefun-game.ts), which is the
// summary the judge reads.
//
// Run it the way the grader does, or locally with an output override:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, named once: dossier text budget, the screenshot rules
// (3–4 images, each at most 256 KiB) and the game folder's size limits.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one deliverable folder into the output directory, if it exists. */
function deliverFolder(name) {
  const from = join(repoDir, name);
  if (!existsSync(from)) return 0;
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  return readdirSync(to, { recursive: true }).length;
}

/**
 * Refuse early, with a readable reason, when the entry could not be scored
 * anyway: the game must have its entry page, and the screenshots must number
 * 3–4 with none over the 256 KiB cap.
 */
function preflight() {
  const problems = [];
  if (!existsSync(join(repoDir, 'game', 'index.html'))) problems.push('game/index.html is missing');
  const shotsDir = join(repoDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > DOSSIER_CAPS.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images, need 3 to ${DOSSIER_CAPS.screenshots.max}`);
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > DOSSIER_CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes, over the 262144 cap`);
  }
  if (problems.length > 0) throw new Error(`turkey-run: cannot hand in — ${problems.join('; ')}`);
  return shots.length;
}

const shotCount = preflight();
mkdirSync(outputDir, { recursive: true });
const gameFiles = deliverFolder('game');
const shotFiles = deliverFolder('screenshots');

const dossier = buildDossier(outputDir, DOSSIER_CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);

// Read the dossier back: the hand-in only counts if the file on disk parses
// and is the very text buildDossier produced.
const onDisk = readFileSync(join(outputDir, 'dossier.json'));
JSON.parse(onDisk.toString('utf8'));
if (!onDisk.equals(Buffer.from(dossier))) throw new Error('turkey-run: dossier.json on disk differs from the built dossier');

console.log(`turkey-run: delivered ${gameFiles} game files and ${shotFiles} screenshots (${shotCount} staged); dossier.json is ${onDisk.length} bytes`);
