import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

let root: string;

// An exported function wins over PATH, which the script itself prepends to.
const RUN = `pg_dump() {
  [ "$1" = "--version" ] && { echo "pg_dump (PostgreSQL) 17.0"; return; }
  while [ $# -gt 1 ]; do [ "$1" = "-f" ] && echo dump > "$2"; shift; done
}
export -f pg_dump
bash "$0"`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'backup-database-'));
  mkdirSync(join(root, 'scripts/db'), { recursive: true });
  copyFileSync(resolve(__dirname, '../backup-database.sh'), join(root, 'scripts/db/backup-database.sh'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it('recommends the guarded restore script, not a plain psql import', () => {
  const { status, stdout } = spawnSync('bash', ['-c', RUN, join(root, 'scripts/db/backup-database.sh')], {
    encoding: 'utf8',
    env: { ...process.env, BACKUP_DATABASE_URL: 'postgresql://u:p@db.test.invalid:5432/x' },
  });

  const file = /Збережено: (\S+\.sql)/.exec(stdout)?.[1];

  expect(status).toBe(0);
  expect(file).toBeDefined();
  expect(stdout).toMatch(/RESTORE_DATABASE_URL="\$NEW_DATABASE_URL" "\S+\/scripts\/db\/restore-backup-to-supabase\.sh" "/);
  expect(stdout).toContain(`restore-backup-to-supabase.sh" "${file}"`);
  expect(stdout).not.toContain('psql');
});
