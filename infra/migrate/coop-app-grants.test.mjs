// The API runs as coop_app, which gets only the grants in the migrations
// (#166). Mocked handler tests never see a 42501, so a handler that writes a
// column or locks a table without a grant passed CI and failed on AWS (#296).
// This reads both sides from source: the SQL in every handler, and the grants
// in the migrations infra/load-db.sh applies.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const INFRA = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HANDLERS = join(INFRA, 'lambda/companies');
const MIGRATIONS = join(INFRA, 'migrate/migrations');

// Splits on commas outside parentheses: "INSERT (a, b), SELECT" -> 2 parts.
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** `${table}:${privilege}` -> Set of columns, or '*' for the whole table. */
export function parseGrants(sql) {
  const grants = new Map();
  const add = (key, cols) => {
    if (grants.get(key) === '*' || cols === '*') return grants.set(key, '*');
    const set = grants.get(key) ?? new Set();
    cols.forEach((c) => set.add(c));
    grants.set(key, set);
  };
  const clean = sql.replace(/--.*$/gm, '');
  const re = /GRANT\s+([\s\S]+?)\s+ON\s+(?:TABLE\s+|SEQUENCE\s+)?([\s\S]+?)\s+TO\s+coop_app\s*;/gi;
  for (const [, privs, targets] of clean.matchAll(re)) {
    for (const target of targets.split(',').map((t) => t.trim().replace(/^public\./, ''))) {
      for (const priv of splitTop(privs)) {
        const m = priv.match(/^(\w+)\s*(?:\(([^)]*)\))?$/);
        const cols = m[2] ? m[2].split(',').map((c) => c.trim()) : '*';
        add(`${target}:${m[1].toUpperCase()}`, cols);
      }
    }
  }
  return grants;
}

function has(grants, table, priv, column) {
  const g = grants.get(`${table}:${priv}`);
  return g === '*' || (g instanceof Set && (column == null ? g.size > 0 : g.has(column)));
}

/** What a piece of SQL needs: [{ table, priv, column? }]. */
export function requiredPrivileges(sql) {
  const needs = [];
  for (const [, table, cols] of sql.matchAll(/INSERT\s+INTO\s+(\w+)\s*\(([^)]*)\)/gi)) {
    for (const column of cols.split(',').map((c) => c.trim())) needs.push({ table, priv: 'INSERT', column });
  }
  for (const [, table, set] of sql.matchAll(/UPDATE\s+(\w+)\s+SET\s+([\s\S]*?)\s+WHERE/gi)) {
    for (const [, column] of set.matchAll(/(?:^|,)\s*(\w+)\s*=/g)) needs.push({ table, priv: 'UPDATE', column });
  }
  for (const [, table] of sql.matchAll(/DELETE\s+FROM\s+(\w+)/gi)) needs.push({ table, priv: 'DELETE' });
  // SELECT privilege is enough to read; a row lock also needs UPDATE on at
  // least one column of every table it reads (PostgreSQL docs, SELECT).
  const locks = /\bFOR\s+(?:NO\s+KEY\s+UPDATE|UPDATE|SHARE|KEY\s+SHARE)\b/i.test(sql);
  for (const [, table] of sql.matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+)\b/g)) {
    needs.push({ table, priv: 'SELECT' });
    if (locks) needs.push({ table, priv: 'UPDATE' });
  }
  return needs;
}

function handlerQueries() {
  const queries = [];
  for (const file of readdirSync(HANDLERS)) {
    if (!file.endsWith('.mjs') || /test/i.test(file)) continue;
    const src = readFileSync(join(HANDLERS, file), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const [, body] of src.matchAll(/`([^`]*)`/g)) {
      if (/\b(SELECT|INSERT|UPDATE|DELETE)\b/.test(body) && /\b(FROM|INTO|SET)\b/.test(body)) {
        queries.push({ file, sql: body });
      }
    }
    // updateCoopPlan builds its SET list from fragments like `position_id = ${...}`.
    if (/SET \$\{sets\.join/.test(src)) {
      for (const [, column] of src.matchAll(/sets\.push\(\s*[`'](\w+) =/g)) {
        queries.push({ file, sql: `UPDATE coop_plans SET ${column} = x WHERE` });
      }
      for (const [, column] of src.matchAll(/'(\w+) = (?:COALESCE|NULL)/g)) {
        queries.push({ file, sql: `UPDATE coop_plans SET ${column} = x WHERE` });
      }
    }
  }
  return queries;
}

function appliedGrants() {
  const loadDb = readFileSync(join(INFRA, 'load-db.sh'), 'utf8');
  const applied = [...new Set([...loadDb.matchAll(/migrations\/(\w+\.sql)/g)].map((m) => m[1]))];
  const sql = applied
    .filter((name) => readdirSync(MIGRATIONS).includes(name))
    .map((name) => readFileSync(join(MIGRATIONS, name), 'utf8'))
    .join('\n');
  return parseGrants(sql);
}

describe('parsers', () => {
  it('reads column and table grants', () => {
    const g = parseGrants(`GRANT INSERT (a, b), SELECT ON TABLE public.t TO coop_app;
      GRANT USAGE, SELECT ON SEQUENCE public.t_id_seq TO coop_app;`);
    expect(has(g, 't', 'INSERT', 'a')).toBe(true);
    expect(has(g, 't', 'INSERT', 'c')).toBe(false);
    expect(has(g, 't', 'SELECT', 'c')).toBe(true);
    expect(has(g, 't_id_seq', 'USAGE')).toBe(true);
  });

  it('sees that FOR UPDATE needs UPDATE', () => {
    expect(requiredPrivileges('SELECT capacity FROM periods WHERE period_id = $1 FOR UPDATE')).toEqual([
      { table: 'periods', priv: 'SELECT' },
      { table: 'periods', priv: 'UPDATE' },
    ]);
  });
});

describe('coop_app grants cover every handler query (#296)', () => {
  const grants = appliedGrants();
  const queries = handlerQueries();

  it('finds the queries it is meant to check', () => {
    const sqls = queries.map((q) => q.sql).join('\n');
    expect(sqls).toMatch(/INSERT INTO plan_reviews/);
    expect(sqls).toMatch(/FROM periods WHERE period_id = \$1 FOR UPDATE/);
    expect(sqls).toMatch(/UPDATE coop_plans SET position_id/);
  });

  it('has every privilege a handler query needs', () => {
    const missing = [];
    for (const { file, sql } of queries) {
      for (const { table, priv, column } of requiredPrivileges(sql)) {
        if (!has(grants, table, priv, column)) {
          missing.push(`${file}: ${priv}${column ? ` (${column})` : ''} ON ${table}`);
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it('can use the sequence of every table a handler inserts into', () => {
    const tables = new Set(queries.flatMap((q) => [...q.sql.matchAll(/INSERT\s+INTO\s+(\w+)/gi)].map((m) => m[1])));
    for (const table of tables) {
      const seq = [...grants.keys()].find((k) => k.startsWith(`${table}_`) && k.endsWith('_seq:USAGE'));
      expect(seq, `USAGE on ${table}'s sequence`).toBeDefined();
    }
  });

  it('locks periods with one column, not the whole table', () => {
    expect(grants.get('periods:UPDATE')).toEqual(new Set(['capacity']));
  });
});
