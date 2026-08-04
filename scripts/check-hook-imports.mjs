#!/usr/bin/env node
/**
 * Static resilience guard: detect React hooks (useState, useEffect, useRef,
 * useCallback, useMemo, useContext) used as bare identifiers without being
 * imported from 'react'.
 *
 * Why: a missing import throws `ReferenceError: useX is not defined` at
 * runtime — crashing every component that calls it (e.g. every game using
 * useTurnNotification) while CI, lint, and build all pass. This check walks
 * the same source the bundler does and fails fast in CI.
 *
 * Namespaced usage (React.useCallback / React.useState) is allowed, since the
 * React default import provides the namespace.
 *
 * Exit 0 = clean, exit 1 = violations found (so CI fails).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const HOOKS = ['useState', 'useEffect', 'useRef', 'useCallback', 'useMemo', 'useContext'];
const ROOT = new URL('../src', import.meta.url).pathname;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) {
      walk(p, out);
    } else if (extname(p) === '.ts' || extname(p) === '.tsx') {
      out.push(p);
    }
  }
  return out;
}

function importsFromReact(content) {
  // e.g. import { a, b as c } from 'react'
  //      import React from 'react'
  //      import * as React from 'react'
  //      import React, { useState } from 'react'
  const imported = new Set();
  let hasReactNamespace = false;
  const stmtRe = /import\s+([^;]*?)\s+from\s+['"]react['"]/g;
  let m;
  while ((m = stmtRe.exec(content))) {
    const spec = m[1];
    if (/\*\s+as\s+React/.test(spec) || /(^|,)\s*React\s*($|,)/.test(spec)) {
      hasReactNamespace = true;
    }
    const named = spec.match(/\{([^}]*)\}/);
    if (named) {
      for (const raw of named[1].split(',')) {
        const part = raw.trim();
        if (!part) continue;
        const alias = part.match(/as\s+(\w+)/);
        const name = (alias ? alias[1] : part).trim();
        imported.add(name);
      }
    }
  }
  return { imported, hasReactNamespace };
}

const violations = [];
for (const file of walk(ROOT)) {
  const content = readFileSync(file, 'utf8');
  const { imported } = importsFromReact(content);
  for (const hook of HOOKS) {
    // bare usage: hook preceded by anything except a word char or a dot
    const bareUsage = new RegExp(`(?<![\\w.])${hook}\\b`).test(content);
    if (bareUsage && !imported.has(hook)) {
      violations.push(`${file} uses \`${hook}\` without importing it from 'react'`);
    }
  }
}

if (violations.length > 0) {
  console.error(`[check-hook-imports] ${violations.length} violation(s) found:\n`);
  for (const v of violations) console.error(`  - ${v}`);
  console.error('\nAdd the missing hooks to an import from \'react\'.');
  process.exit(1);
}
console.log('[check-hook-imports] OK — all React hooks are properly imported.');
