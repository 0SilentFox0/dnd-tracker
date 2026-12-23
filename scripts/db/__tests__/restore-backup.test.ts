import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../restore-backup-to-supabase.sh');

const HOST = 'db.test.invalid';

const URL = `postgresql://postgres.ref1:s3cret@${HOST}:5432/target`;

const row = (...cells: string[]) => cells.join('\t');

const DUMP = [
  '\\restrict abc',
  'SET lock_timeout = 0;',
  'BEGIN;',
  'COPY auth.schema_migrations (version) FROM stdin;',
  'auth-version',
  '\\.',
  'COPY auth.users (id, email) FROM stdin;',
  row('u1', 'a@b.c'),
  '\\.',
  'COPY public._prisma_migrations (id, migration_name) FROM stdin;',
  row('m1', 'prisma-migration'),
  '\\.',
  'COPY public.notes (body) FROM stdin;',
  'COMMIT;',
  '\\.',
  'COMMIT;',
  '-- PostgreSQL database dump complete',
  '\\unrestrict abc',
  '',
].join('\n');

let dir: string;

let backup: string;

// Stub psql: the probe call prints the target, the import call records its arguments and SQL.
const PSQL_STUB = `#!/usr/bin/env bash
file=""; prev=""
for a in "$@"; do [ "$prev" = "-f" ] && file="$a"; prev="$a"; done
printf '%s\\n' "$@" >> "$STUB_DIR/args"
if [ -n "$file" ]; then cp "$file" "$STUB_DIR/import.sql"; exit "\${STUB_EXIT:-0}"; fi
cat > /dev/null
printf '${HOST}|5432|target|postgres.ref1\\n'
`;

function run(args: string[], { input = `${HOST}\n`, env = {} as Record<string, string> } = {}) {
  const result = spawnSync('bash', [SCRIPT, ...args], {
    input,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      STUB_DIR: dir,
      RESTORE_DATABASE_URL: URL,
      ...env,
    },
  });

  return { status: result.status, output: result.stdout + result.stderr };
}

const imported = () => existsSync(join(dir, 'import.sql'));

const importSql = () => readFileSync(join(dir, 'import.sql'), 'utf8');

const psqlArgs = () => readFileSync(join(dir, 'args'), 'utf8').split('\n');

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'restore-backup-'));
  backup = join(dir, 'backup.sql');
  writeFileSync(backup, DUMP);
  writeFileSync(join(dir, 'psql'), PSQL_STUB);
  chmodSync(join(dir, 'psql'), 0o755);
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('restore-backup-to-supabase.sh', () => {
  it('imports in one transaction and never prints the password', () => {
    const { status, output } = run(['--clean', backup]);

    expect(status).toBe(0);
    expect(output).toContain(HOST);
    expect(output).toContain(backup);
    expect(output).not.toContain('s3cret');
    expect(psqlArgs()).toEqual(expect.arrayContaining(['--single-transaction', 'ON_ERROR_STOP=1']));
    expect(importSql()).toMatch(/TRUNCATE/);
  });

  it('drops transaction control and migration history, keeps table rows', () => {
    run([backup]);

    const sql = importSql();

    expect(sql).not.toMatch(/TRUNCATE|BEGIN;|restrict|auth-version|prisma-migration/);
    expect(sql.match(/^COMMIT;$/gm)).toHaveLength(1);
    expect(sql).toContain('FROM stdin;\nCOMMIT;\n\\.');
    expect(sql).toContain(row('u1', 'a@b.c'));
  });

  it.each([
    ['no input', ''],
    ['another host', 'localhost\n'],
  ])('aborts before the import on %s', (_, input) => {
    expect(run(['--clean', backup], { input }).status).not.toBe(0);
    expect(imported()).toBe(false);
  });

  it.each([
    ['a missing file', () => ['/nope/backup.sql']],
    ['an unknown option', () => ['--claen', backup]],
    ['two files', () => [backup, backup]],
  ])('rejects %s', (_, args) => {
    expect(run(args()).status).not.toBe(0);
    expect(existsSync(join(dir, 'args'))).toBe(false);
  });

  it.each([
    ['cut off', DUMP.replace('-- PostgreSQL database dump complete', '')],
    ['switching databases', DUMP.replace('BEGIN;', '\\connect other')],
    ['without public data', DUMP.replaceAll('COPY public.', 'COPY other.')],
  ])('rejects a dump %s', (_, dump) => {
    writeFileSync(backup, dump);

    expect(run(['--clean', backup]).status).not.toBe(0);
    expect(imported()).toBe(false);
  });

  it('leaves auth alone when the dump has no auth users', () => {
    writeFileSync(backup, DUMP.replace('COPY auth.users', 'COPY public.users'));
    run(['--clean', backup]);

    expect(importSql()).toContain("schemaname IN ('public')");
  });

  it.each([
    ['?pgbouncer=true&sslmode=require', '?sslmode=require'],
    ['?sslmode=require&pgbouncer=true&connection_limit=1', '?sslmode=require'],
    ['?pgbouncer=true', ''],
    ['?schema=public&connect_timeout=5&sslmode=require', '?connect_timeout=5&sslmode=require'],
  ])('cleans Prisma parameters from %s', (query, expected) => {
    run([backup], { env: { RESTORE_DATABASE_URL: URL + query } });

    expect(psqlArgs()).toContain(URL + expected);
  });

  it('refuses an empty RESTORE_DATABASE_URL instead of using .env files', () => {
    expect(run([backup], { env: { RESTORE_DATABASE_URL: '' } }).status).not.toBe(0);
    expect(existsSync(join(dir, 'args'))).toBe(false);
  });

  it('fails when psql fails', () => {
    expect(run([backup], { env: { STUB_EXIT: '3' } }).status).not.toBe(0);
  });
});
