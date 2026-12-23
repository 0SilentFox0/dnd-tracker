import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envWithoutGit, tempRepo } from './helpers/temp-repo';

const HOOK = path.resolve(__dirname, '../../scripts/git-hooks/pre-push');

const LOG = 'pnpm.log';

describe('the lint step of pre-push', () => {
    let repo: ReturnType<typeof tempRepo>;

    const commit = (...files: string[]) => {
        files.forEach((file) => repo.write(file));
        repo.commit();
    };

    const push = () => {
        const { dir } = repo;

        const run = spawnSync('sh', [HOOK], {
            cwd: dir,
            env: { ...envWithoutGit(), PATH: `${dir}/.git/bin:${process.env.PATH}` },
            input: '',
            encoding: 'utf8',
        });

        const log = fs.readFileSync(path.join(dir, '.git', LOG), 'utf8');

        const [, linted] = /^.*exec eslint .*?\.eslintcache ?(.*)$/m.exec(
            log
        ) ?? [null, null];

        return { status: run.status, out: run.stdout, linted, log };
    };

    beforeEach(() => {
        repo = tempRepo('pre-push-');

        const { dir, git } = repo;

        fs.mkdirSync(path.join(dir, '.git/bin'));
        fs.writeFileSync(
            path.join(dir, '.git/bin/pnpm'),
            `#!/bin/sh\necho "$*" >> "${dir}/.git/${LOG}"\n`,
            { mode: 0o755 }
        );
        commit('old.ts', 'gone.ts');
        git('checkout', '-qb', 'topic');
    });

    afterEach(() => repo.remove());

    it('lints what changed since main, .mts too, and goes on', () => {
        fs.rmSync(path.join(repo.dir, 'gone.ts'));
        commit('a/[id]/b c.tsx', 'd.mts', 'e.mjs', 'f.md', 'ї.ts');

        const { status, linted, log } = push();

        expect(status).toBe(0);
        expect(linted).toBe('a/[id]/b c.tsx d.mts e.mjs ї.ts');
        expect(log).toContain('tsc --noEmit');
    });

    it('leaves out a file deleted in the working tree', () => {
        commit('a.ts', 'z.ts');
        fs.rmSync(path.join(repo.dir, 'z.ts'));

        expect(push()).toMatchObject({ status: 0, linted: 'a.ts' });
    });

    it('does not start eslint without changed files', () => {
        commit('f.md');

        expect(push()).toMatchObject({ status: 0, linted: null });
    });

    it('skips with a message when there is no main to compare with', () => {
        commit('a.ts');
        repo.git('branch', '-qD', 'main');

        const { status, out, linted, log } = push();

        expect(status).toBe(0);
        expect(linted).toBeNull();
        expect(out).toContain('no main or origin/main');
        expect(log).toContain('tsc --noEmit');
    });
});
