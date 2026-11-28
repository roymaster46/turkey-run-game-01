// Gobble Dash 5 — the entrypoint. It stages the game and the screenshots
// into the output directory and builds the dossier the judge reads.
//
// The output directory is a mount point in the grader: it may be emptied but
// never removed, so this empties only its entries and then copies the game
// and screenshots trees in. The dossier caps come from the competition kit.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function emptyContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function stageTree(src: string, dest: string): void {
  if (!existsSync(src)) return;
  cpSync(src, dest, { recursive: true });
}

emptyContents(out);
stageTree(join(here, 'game'), join(out, 'game'));
stageTree(join(here, 'screenshots'), join(out, 'screenshots'));

// buildDossier returns the dossier as canonical JSON bytes; it does not
// write the file itself, so the entrypoint writes it to dossier.json.
var dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

console.log('Gobble Dash 5 dossier written to', out, '(' + dossier.byteLength + ' bytes)');
