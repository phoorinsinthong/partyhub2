#!/usr/bin/env node
/**
 * Static consistency guard: ensure the set of selectable games matches the
 * game registry and game metadata exactly.
 *
 * Three places must agree on game ids:
 *   1. src/pages/lobby/GameSelector.tsx  -> `{ id: 'x', ... }` in gameCategories
 *   2. src/utils/gameRegistry.tsx         -> keys of GAME_COMPONENTS (lazy imports)
 *   3. src/utils/gameData.ts              -> keys of GAME_NAMES / GAME_ICONS
 *
 * A game that is selectable but missing from the registry silently falls back
 * to the "กำลังรอสักครู่..." placeholder (or errors) instead of loading — the
 * same class of "select a game and it breaks" bug we guard against.
 *
 * Exit 0 = clean, exit 1 = mismatch (fails CI).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

function read(rel) {
  return readFileSync(join(SRC, rel), 'utf8');
}

function objectKeys(body) {
  const found = [];
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*:/g;
  let m;
  while ((m = re.exec(body))) found.push(m[1]);
  return found;
}

function extractObject(content, name) {
  // Find `NAME ... = { ... };` and return the object body (first `{` after the
  // first occurrence of NAME through the next `};`).
  const start = content.indexOf(name);
  if (start < 0) return null;
  const eq = content.indexOf('=', start);
  if (eq < 0) return null;
  const open = content.indexOf('{', eq);
  if (open < 0) return null;
  const close = content.indexOf('};', open);
  if (close < 0) return null;
  return content.slice(open + 1, close);
}

const selector = read('pages/lobby/GameSelector.tsx');
const registry = read('utils/gameRegistry.tsx');
const gameData = read('utils/gameData.ts');

const selectorIds = [...new Set([...selector.matchAll(/id:\s*'([^']+)'/g)].map(m => m[1]))];
const registryKeys = [...new Set(objectKeys(extractObject(registry, 'GAME_COMPONENTS') || ''))];
const nameKeys = [...new Set(objectKeys(extractObject(gameData, 'GAME_NAMES') || ''))];
const iconKeys = [...new Set(objectKeys(extractObject(gameData, 'GAME_ICONS') || ''))];

const problems = [];
const s = (a) => new Set(a);

// Every selectable game must be registered + have a name + have an icon.
for (const id of selectorIds) {
  if (!s(registryKeys).has(id)) problems.push(`Game "${id}" is in the Lobby list but NOT registered in gameRegistry (won't load).`);
  if (!s(nameKeys).has(id)) problems.push(`Game "${id}" is in the Lobby list but missing from GAME_NAMES.`);
  if (!s(iconKeys).has(id)) problems.push(`Game "${id}" is in the Lobby list but missing from GAME_ICONS.`);
}

// Every registered game should be selectable (no orphaned registry entries).
for (const id of registryKeys) {
  if (!s(selectorIds).has(id)) problems.push(`Game "${id}" is registered but NOT in the Lobby list (orphaned).`);
}

// Registry, names, and icons key sets must match each other.
if (JSON.stringify([...s(registryKeys)].sort()) !== JSON.stringify([...s(nameKeys)].sort()))
  problems.push('GAME_COMPONENTS keys do not match GAME_NAMES keys.');
if (JSON.stringify([...s(registryKeys)].sort()) !== JSON.stringify([...s(iconKeys)].sort()))
  problems.push('GAME_COMPONENTS keys do not match GAME_ICONS keys.');

if (problems.length > 0) {
  console.error(`[check-game-registry] ${problems.length} problem(s) found:\n`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error('\nKeep GameSelector, gameRegistry, and gameData ids in sync.');
  process.exit(1);
}
console.log(
  `[check-game-registry] OK — ${selectorIds.length} selectable games all registered & named (selector=registry=GAME_NAMES=GAME_ICONS).`
);
