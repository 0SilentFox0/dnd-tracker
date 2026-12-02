import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT } from './helpers/static-graph';

const API_DIR = path.join(ROOT, 'app/api');

const ALLOWED = new Set(['app/api/health/route.ts']);

function apiFiles(dir: string): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
            e.isDirectory()
                ? e.name === '__tests__'
                    ? []
                    : apiFiles(path.join(dir, e.name))
                : e.name.endsWith('.ts')
                  ? [path.join(dir, e.name)]
                  : []
        );
}

describe('app/api stays free of direct DB access', () => {
    it('no app/api file uses prisma directly (health route is the only exception)', () => {
        const offenders = apiFiles(API_DIR)
            .map((f) => path.relative(ROOT, f))
            .filter((f) => !ALLOWED.has(f))
            .filter((f) =>
                /from '@\/lib\/db'|\bprisma\./.test(
                    fs.readFileSync(path.join(ROOT, f), 'utf8')
                )
            );

        expect(offenders).toEqual([]);
    });
});
