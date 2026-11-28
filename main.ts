// Gobble Dash 3 — entry program (Node 22, standard library only).
// Copies game/ + screenshots/ beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library.
//
// Grader rule, learned the hard way: /output is a writable MOUNT POINT the
// grader's user (65534) cannot delete, so this program NEVER removes the
// output directory itself — it empties only the ENTRIES inside it, then
// re-creates game/ and screenshots/ fresh. A stale file from an earlier
// run can therefore never survive into the dossier.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Empty the output directory's CONTENTS (never the directory itself).
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The dossier needs real renders: refuse to hand in a screenshot-less entry.
const shots = readdirSync(join(out, 'screenshots')).filter((f) => /\.(png|jpe?g)$/i.test(f));
if (shots.length < 4) {
  throw new Error(`Gobble Dash 3: expected 4 screenshots, found ${shots.length} — take them first (node turkey-test-v3.mjs shots)`);
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files, or a path under game/ over 1000 bytes).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`Gobble Dash 3: wrote ${join(out, 'dossier.json')} (${shots.length} screenshots, ${statSync(join(out, 'dossier.json')).size} bytes)`);
