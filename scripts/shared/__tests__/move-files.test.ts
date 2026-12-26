import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { moveFiles } from '../move-files';

const roots: string[] = [];

afterAll(() => {
    for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

const git = (cwd: string, ...args: string[]) => {
    const env = { ...process.env };

    for (const key of Object.keys(env))
        if (key.startsWith('GIT_')) delete env[key];

    return execFileSync(
        'git',
        ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
        { cwd, env, encoding: 'utf8' }
    );
};

function repo(files: Record<string, string>) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'move-files-'));

    roots.push(root);

    for (const [name, text] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
        fs.writeFileSync(path.join(root, name), text);
    }

    git(root, 'init', '-q');
    git(root, 'add', '.');
    git(root, 'commit', '-qm', 'init');

    return root;
}

const read = (root: string, name: string) =>
    fs.readFileSync(path.join(root, name), 'utf8');

const list = (moves: [string, string][]) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'move-list-'));

    roots.push(dir);
    fs.writeFileSync(
        path.join(dir, 'list.tsv'),
        moves.map((m) => m.join('\t')).join('\n')
    );

    return [path.join(dir, 'list.tsv')];
};

const FILES = {
    'zz/a/one.ts': "import { two } from './two';\nimport '../top';\n",
    'zz/a/two.ts': 'export const two = 2;\n',
    'zz/a/index.ts': "export * from './two';\n",
    'zz/a/__tests__/two.test.ts': [
        "import { two } from '../two';",
        "vi.mock('@/zz/a/two', async () => vi.importActual<typeof import('../two')>('../two'));",
        "const root = path.resolve(__dirname, '../../..');",
        '',
    ].join('\n'),
    'zz/top.ts':
        "export type T = import('@/zz/a/two').T;\nconst u = new URL('./a/two.ts', import.meta.url);\n",
    'zz/style.css': "@import './a/x.css';\n",
    'zz/a/x.css': '',
    'ratchets/list.json': '{\n    "zz/a/two.ts": 1,\n    "zz/b.ts": 2\n}\n',
    'CLAUDE.md': 'see `zz/a/two.ts`, not xzz/a/two.ts or zz/a/*.ts\n',
    'docs/archive/old.md': 'zz/a/two.ts\n',
    'tool.mjs': "import './zz/a/two.ts';\n",
    'zz/a/__tests__/__snapshots__/two.test.ts.snap': 'snap\n',
};

const MOVES: [string, string][] = [
    ['zz/a/two.ts', 'zz/c/two.ts'],
    ['zz/a/__tests__/two.test.ts', 'zz/c/__tests__/two.test.ts'],
    ['zz/a/x.css', 'zz/c/x.css'],
];

describe('moveFiles', () => {
    it('moves and rewrites specifiers and written paths', () => {
        const root = repo(FILES);

        const report = moveFiles(
            root,
            list([
                ...MOVES,
                [
                    'zz/a/__tests__/__snapshots__/two.test.ts.snap',
                    'zz/c/__tests__/__snapshots__/two.test.ts.snap',
                ],
            ])
        );

        expect(report.errors).toEqual([]);
        expect(read(root, 'zz/a/one.ts')).toBe(
            "import { two } from '@/zz/c/two';\nimport '../top';\n"
        );
        expect(read(root, 'zz/a/index.ts')).toBe(
            "export * from '@/zz/c/two';\n"
        );
        expect(read(root, 'zz/c/__tests__/two.test.ts')).toBe(
            [
                "import { two } from '../two';",
                "vi.mock('@/zz/c/two', async () => vi.importActual<typeof import('../two')>('../two'));",
                "const root = path.resolve(__dirname, '../../..');",
                '',
            ].join('\n')
        );
        expect(read(root, 'zz/top.ts')).toBe(
            "export type T = import('@/zz/c/two').T;\nconst u = new URL('@/zz/c/two.ts', import.meta.url);\n"
        );
        expect(read(root, 'zz/style.css')).toBe("@import '@/zz/c/x.css';\n");
        expect(read(root, 'tool.mjs')).toBe("import './zz/c/two.ts';\n");
        expect(read(root, 'ratchets/list.json')).toBe(
            '{\n    "zz/b.ts": 2,\n    "zz/c/two.ts": 1\n}\n'
        );
        expect(read(root, 'CLAUDE.md')).toBe(
            'see `zz/c/two.ts`, not xzz/a/two.ts or zz/a/*.ts\n'
        );
        expect(read(root, 'docs/archive/old.md')).toBe('zz/a/two.ts\n');
        expect(report.globs).toEqual(['CLAUDE.md:1  zz/a/*.ts']);
    });

    it('stops before any change on a bad list or a dirty file', () => {
        const root = repo(FILES);

        expect(
            moveFiles(
                root,
                list([
                    ['zz/a/two.ts', 'zz/top.ts'],
                    ['zz/a/one.ts', 'zz/a/two.ts'],
                ])
            ).errors
        ).not.toEqual([]);

        fs.appendFileSync(path.join(root, 'zz/a/one.ts'), '// edit\n');

        expect(moveFiles(root, list(MOVES)).errors).toEqual([
            'uncommitted changes: zz/a/one.ts',
        ]);
        expect(git(root, 'status', '--porcelain')).toBe(' M zz/a/one.ts\n');
    });

    it('rewrites imports for files that were moved before', () => {
        const root = repo({
            'zz/c/two.ts': "import '../top';\n",
            'zz/top.ts': '',
            'zz/a/late.ts': "import './two';\n",
        });

        const report = moveFiles(
            root,
            list([
                ['zz/a/two.ts', 'zz/c/two.ts'],
                ['zz/a/gone.ts', 'zz/c/gone.ts'],
            ])
        );

        expect(report.skipped).toHaveLength(1);
        expect(report.missing).toHaveLength(1);
        expect(read(root, 'zz/a/late.ts')).toBe("import '@/zz/c/two';\n");
        expect(read(root, 'zz/c/two.ts')).toBe("import '../top';\n");
    });

    it('changes nothing on a dry run', () => {
        const root = repo(FILES);

        const report = moveFiles(root, list(MOVES), { dryRun: true });

        expect(report.rewritten).toContain('zz/a/one.ts');
        expect(git(root, 'status', '--porcelain')).toBe('');
    });
});
