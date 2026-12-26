import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

import {
    collectOversize,
    countLines,
    fileSizeProblems,
    listStylesheets,
} from './helpers/file-size';
import { formattedForLimit } from './helpers/formatted';
import { listSourceFiles } from './helpers/type-escapes';

const exempt: Record<string, number> = JSON.parse(
    fs.readFileSync(
        path.resolve(__dirname, '../../ratchets/file-size-exempt.json'),
        'utf8'
    )
);

describe('file-size', () => {
    it('no file passes 500 lines unless exempt, none grows, no entry is stale', async () => {
        expect(fileSizeProblems(await collectOversize(), exempt)).toEqual([]);
    }, 120_000);

    it('counts a wide line as the formatter breaks it', async () => {
        const wide = `export const table = { ${Array.from({ length: 1200 }, (_, i) => `k${i}: ${i}`).join(', ')} };\n`;

        expect(countLines(wide)).toBe(1);
        expect(
            countLines(await formattedForLimit(wide, 'lib/a.ts', 500))
        ).toBeGreaterThan(600);
    });

    it.each([
        'types/battle.ts',
        'scripts/sim/battle-sweep.ts',
        'data/templates/manifests.ts',
    ])('scans %s', (file) => expect(listSourceFiles()).toContain(file));

    it('holds stylesheets to the limit too', async () => {
        const css = listSourceFiles(['app'], /\.css$/);

        expect(css).toContain('app/globals.css');
    });

    it('every stylesheet parses on its own, so a cut cannot split a rule', () => {
        const broken = listStylesheets().flatMap((file) => {
            try {
                postcss.parse(fs.readFileSync(file, 'utf8'), { from: file });

                return [];
            } catch (error) {
                return [`${file}: ${(error as Error).message}`];
            }
        });

        expect(broken).toEqual([]);
    });

    it('counts lines, ignoring a trailing newline', () => {
        expect(countLines('a\nb\n')).toBe(2);
        expect(countLines('a\nb')).toBe(2);
        expect(countLines('')).toBe(0);
    });

    it('reports new, grown, shrunk and stale files', () => {
        expect(
            fileSizeProblems(
                { 'new.ts': 501, 'grown.ts': 620 },
                { 'grown.ts': 600, 'gone.ts': 510 }
            )
        ).toHaveLength(3);

        expect(fileSizeProblems({ 'a.ts': 590 }, { 'a.ts': 600 })).toEqual([
            'lower the entry: a.ts has 590, exempt 600',
        ]);
        expect(fileSizeProblems({ 'a.ts': 600 }, { 'a.ts': 600 })).toEqual([]);
    });
});
