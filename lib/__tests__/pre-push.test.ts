import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const HOOK = path.resolve(__dirname, '../../scripts/git-hooks/pre-push');

const LOG = 'pnpm.log';

// inside a hook git sets GIT_DIR, which would point these commands at the real repo
const env = (): NodeJS.ProcessEnv => ({
    ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))
    ),
    NODE_ENV: 'test',
});

describe('the lint step of pre-push', () => {
    let dir: string;

    const git = (...args: string[]) =>
        execFileSync(
            'git',
            ['-c', 'user.name=t', '-c', 'user.email=t@t.t', ...args],
            { cwd: dir, env: env(), stdio: 'pipe' }
        );

    const write = (file: string) => {
        fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        fs.writeFileSync(path.join(dir, file), 'x\n');
    };

    const commit = (...files: string[]) => {
        files.forEach(write);
        git('add', '-A');
        git('commit', '-qm', 'x');
    };

    const push = () => {
        const run = spawnSync('sh', [HOOK], {
            cwd: dir,
            env: { ...env(), PATH: `${dir}/.git/bin:${process.env.PATH}` },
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
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-push-'));
        git('init', '-q', '-b', 'main');
        fs.mkdirSync(path.join(dir, '.git/bin'));
        fs.writeFileSync(
            path.join(dir, '.git/bin/pnpm'),
            `#!/bin/sh\necho "$*" >> "${dir}/.git/${LOG}"\n`,
            { mode: 0o755 }
        );
        commit('old.ts', 'gone.ts');
        git('checkout', '-qb', 'topic');
    });

    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    it('lints what changed since main, .mts too, and goes on', () => {
        fs.rmSync(path.join(dir, 'gone.ts'));
        commit('a/[id]/b c.tsx', 'd.mts', 'e.mjs', 'f.md', 'ї.ts');

        const { status, linted, log } = push();

        expect(status).toBe(0);
        expect(linted).toBe('a/[id]/b c.tsx d.mts e.mjs ї.ts');
        expect(log).toContain('tsc --noEmit');
    });

    it('leaves out a file deleted in the working tree', () => {
        commit('a.ts', 'z.ts');
        fs.rmSync(path.join(dir, 'z.ts'));

        expect(push()).toMatchObject({ status: 0, linted: 'a.ts' });
    });

    it('does not start eslint without changed files', () => {
        commit('f.md');

        expect(push()).toMatchObject({ status: 0, linted: null });
    });

    it('skips with a message when there is no main to compare with', () => {
        commit('a.ts');
        git('branch', '-qD', 'main');

        const { status, out, linted, log } = push();

        expect(status).toBe(0);
        expect(linted).toBeNull();
        expect(out).toContain('no main or origin/main');
        expect(log).toContain('tsc --noEmit');
    });
});
