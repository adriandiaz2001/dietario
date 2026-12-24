import 'server-only';

type Row = Record<string, unknown>;
export type Run = <T extends Row = Row>(sql: string, params?: unknown[]) => Promise<T[]>;
type DB = { run: Run; tx: <T>(fn: (run: Run) => Promise<T>) => Promise<T> };

const SCHEMA = `
create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null,
  password text not null,
  recovery text,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);
create table if not exists items (
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create table if not exists attempts (
  key text primary key,
  count int not null,
  resets_at timestamptz not null
);
create table if not exists config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists devices (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists devices_user on devices(user_id);
create table if not exists sent (
  user_id text not null references users(id) on delete cascade,
  key text not null,
  at timestamptz not null default now(),
  primary key (user_id, key)
);`;
const STATEMENTS = SCHEMA.split(';').map(s => s.trim()).filter(Boolean);

export class NoDatabase extends Error {}

/** Vercel permite poner un prefijo a las variables de la base de datos (por ejemplo STORAGE_DATABASE_URL). */
function address() {
  const e = process.env, key = Object.keys(e).sort().find(k => /_(DATABASE|POSTGRES)_URL$/.test(k) && e[k]);
  return e.DATABASE_URL || e.POSTGRES_URL || (key && e[key]);
}

async function connect(): Promise<DB> {
  const url = address();
  let db: DB;
  if (url) {
    const { Pool } = await import('pg');
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
    pool.on('error', e => console.error('Conexión de Postgres perdida:', e.message));
    db = {
      run: async (sql, params) => (await pool.query(sql, params as unknown[])).rows,
      tx: async fn => {
        const c = await pool.connect();
        try {
          await c.query('begin');
          const out = await fn(async (sql, params) => (await c.query(sql, params as unknown[])).rows);
          await c.query('commit');
          return out;
        } catch (e) {
          await c.query('rollback').catch(() => {});
          throw e;
        } finally { c.release(); }
      },
    };
  } else {
    if (process.env.VERCEL) throw new NoDatabase('Falta DATABASE_URL: conecta una base de datos Postgres al proyecto.');
    const { PGlite } = await import('@electric-sql/pglite');
    const { mkdirSync } = await import('node:fs');
    const dir = process.env.DATA_DIR || './data';
    mkdirSync(dir, { recursive: true });
    const lite = await PGlite.create(`${dir}/pg`);
    db = {
      run: async (sql, params) => (await lite.query(sql, params as unknown[])).rows as never,
      tx: fn => lite.transaction(t => fn(async (sql, params) => (await t.query(sql, params as unknown[])).rows as never)),
    };
  }
  await db.tx(async run => {
    // Evita que dos instancias creen las tablas a la vez.
    await run('select pg_advisory_xact_lock(727001)');
    for (const s of STATEMENTS) await run(s);
  });
  return db;
}

const g = globalThis as unknown as { __db?: Promise<DB> };
export function db(): Promise<DB> {
  g.__db ??= connect().catch(e => { g.__db = undefined; throw e; });
  return g.__db;
}
export const run: Run = async (sql, params) => (await db()).run(sql, params);
export const tx = async <T>(fn: (run: Run) => Promise<T>) => (await db()).tx(fn);
