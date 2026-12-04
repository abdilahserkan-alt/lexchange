// LEXCHANGE hand-in: stages the entry for the dossier house.
//
// The grader runs this file under Node 22, offline, with nothing installed,
// against a read-only copy of the repository. Its whole job is to gather the
// two folders the entry is made of into the output folder and ask the
// vendored dossier library to describe them. The dossier it writes is the
// entry's own description; the gate rebuilds the same dossier and compares
// the two byte for byte, so this file must not add, drop or reshape anything
// on the way through.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier as makeDossier } from "./vendor/makefun-game.ts";

// The dossier caps the gate hands the library, written as plain arithmetic
// so the numbers stay readable: the text budget, the screenshot budget, and
// the game tree budget (993 entries because the platform caps the whole
// output at 1000 and the rest of the output takes the other seven).
const KIB = 1024;
const MIB = 1024 * KIB;
const DOSSIER_CAPS = {
  text_max_bytes: 160 * KIB,
  screenshots: { max: 4, max_bytes: 256 * KIB },
  game_max_files: 993,
  game_max_bytes: 48 * MIB,
};

// Where the finished entry lands. The grader sets MAKEFUN_OUTPUT_DIR to its
// own /output; running it by hand with the variable unset drops the result
// in ./out next to the repository.
function outputFolder(root: string): string {
  const named = process.env.MAKEFUN_OUTPUT_DIR;
  if (named !== undefined && named.trim() !== "") return named;
  return join(root, "out");
}

// The repository's own root, taken from this file's location rather than the
// working directory, so the hand-in works wherever it is launched from.
function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

// Mirrors one of the entry's folders into the output folder, replacing
// whatever an earlier run left there so a stale file can never ride along.
function mirrorFolder(from: string, to: string): void {
  if (existsSync(to)) rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

function handIn(): void {
  const root = repoRoot();
  const out = outputFolder(root);
  mkdirSync(out, { recursive: true });
  mirrorFolder(join(root, "game"), join(out, "game"));
  mirrorFolder(join(root, "screenshots"), join(out, "screenshots"));
  const dossier = makeDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, "dossier.json"), dossier);
}

try {
  handIn();
} catch (error) {
  console.error(`LEXCHANGE hand-in failed: ${(error as Error).message}`);
  process.exit(1);
}
