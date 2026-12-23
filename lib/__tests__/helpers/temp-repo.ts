import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// inside a hook git sets GIT_DIR, which would point these commands at the real repo
export const envWithoutGit = (): NodeJS.ProcessEnv => ({
    ...Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))
    ),
    NODE_ENV: 'test',
});

export function tempRepo(prefix: string) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));

    const git = (...args: string[]) =>
        execFileSync(
            'git',
            ['-c', 'user.name=t', '-c', 'user.email=t@t.t', ...args],
            { cwd: dir, env: envWithoutGit(), stdio: 'pipe' }
        );

    const write = (file: string, text = 'x\n') => {
        fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        fs.writeFileSync(path.join(dir, file), text);
    };

    const commit = () => {
        git('add', '-A');
        git('commit', '-qm', 'x');
    };

    git('init', '-q', '-b', 'main');

    return {
        dir,
        git,
        write,
        commit,
        remove: () => fs.rmSync(dir, { recursive: true, force: true }),
    };
}
