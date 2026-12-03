import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROOT } from './helpers/static-graph';

const PAGES_DIR = path.join(ROOT, 'app/(app)');

const exempt: string[] = JSON.parse(
    fs.readFileSync(
        path.join(ROOT, 'ratchets/page-no-prisma-exempt.json'),
        'utf8'
    )
);

const pageFiles = (dir: string): string[] =>
    fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
            e.isDirectory()
                ? pageFiles(path.join(dir, e.name))
                : e.name === 'page.tsx'
                  ? [path.join(dir, e.name)]
                  : []
        );

const usesPrisma = (rel: string): boolean =>
    /from '@\/lib\/db'|\bprisma\./.test(
        fs.readFileSync(path.join(ROOT, rel), 'utf8')
    );

describe('app/(app) pages stay free of direct DB access', () => {
    const pages = pageFiles(PAGES_DIR).map((f) => path.relative(ROOT, f));

    it('no page.tsx uses prisma directly unless exempt', () => {
        const offenders = pages
            .filter((f) => !exempt.includes(f))
            .filter(usesPrisma);

        expect(offenders).toEqual([]);
    });

    it('exempt entries still exist and still use prisma (shrink the list)', () => {
        const stale = exempt.filter(
            (f) => !pages.includes(f) || !usesPrisma(f)
        );

        expect(stale).toEqual([]);
    });
});
