// main.ts — the hand-in program for CHAIN & PRESS FC.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// vendored make.fun library. Node 22 standard library only, no network,
// deterministic: two runs write byte-identical output, from any cwd.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Paths are anchored to this file, never to the working directory, so the
// program works from any cwd (a past entry was rejected for cwd paths).
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

// Start from a clean output directory so a stale file can never leak in.
// Never remove, rename or recreate the output directory itself: in the
// grader it is a mount point the runner cannot delete (EACCES), so clear
// only the entries inside it, then recreate the subdirectories.
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

// Copy the game and its screenshots, file by file. cpSync copies in
// directory order; the bytes written are the files themselves, so the
// output is byte-identical on every run regardless of listing order.
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// The dossier is exactly what the vendored library writes from the
// output directory, under the bounty's caps. buildDossier is deterministic
// (sorted keys, no timestamps), so the dossier bytes match on every run.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
