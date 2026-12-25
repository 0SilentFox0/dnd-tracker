import { existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

import { readSource } from '@/lib/i18n/test/import-graph';

// type imports are erased, `import()` is a chunk of its own: only static imports reach the first load
const TYPE_ONLY = /(?:import|export)\s+type\s[^;"']*?from\s*["'][^"']+["'];?/g;

const STATIC = /(?:\bfrom|^\s*import)\s*["']((?:@\/|\.\.?\/)[^"']+)["']/gm;

function resolve(from: string, spec: string) {
    const base = spec.startsWith('@/')
        ? spec.slice(2)
        : normalize(join(dirname(from), spec));

    return ['.ts', '.tsx', '/index.ts', '/index.tsx', '']
        .map((ext) => `${base}${ext}`)
        .find((p) => /\.tsx?$/.test(p) && existsSync(join(process.cwd(), p)));
}

function firstLoad(entry: string): string[] {
    const seen = new Set([entry]);

    for (const file of seen)
        for (const [, spec] of readSource(file)
            .replace(TYPE_ONLY, '')
            .matchAll(STATIC)) {
            const next = resolve(file, spec);

            if (next) seen.add(next);
        }

    return [...seen];
}

const matching = (entry: string, pattern: RegExp) =>
    firstLoad(entry).filter((file) => pattern.test(file));

const APP = 'app/(app)/campaigns/[id]';

describe('what a client entry loads', () => {
    it('follows the imports', () => {
        expect(
            matching(`${APP}/dm/units/page-client.tsx`, /UnitCard\.tsx$/)
        ).toHaveLength(1);
    });

    it.each(['units', 'spells', 'artifacts'])(
        'the %s list loads neither the battle pipeline, the import core, a form nor the effect registry',
        (list) => {
            expect(
                matching(
                    `${APP}/dm/${list}/page-client.tsx`,
                    /^lib\/(utils\/battle\/(pipeline\/|kit\/|turn\/advance-turn)|utils\/content\/import\/|hooks\/(units|races|artifacts)\/form\/|utils\/abilities\/registry\/effects\/)/
                )
            ).toEqual([]);
        }
    );

    it('a player of a battle does not load the DM map tools', () => {
        expect(
            matching(
                `${APP}/battles/[battleId]/page-client.tsx`,
                /^components\/.*\/(MapDmTools|MapToolPalette|BrushSettingsCard)\.tsx$/
            )
        ).toEqual([]);
    });

    it.each([
        `${APP}/battles/[battleId]/page-client.tsx`,
        `${APP}/dm/maps/[mapId]/page-client.tsx`,
        `${APP}/dm/units/page-client.tsx`,
    ])('%s does not load the spell card model', (entry) => {
        expect(matching(entry, /spells\/(card-model|list-row)\.ts$/)).toEqual(
            []
        );
    });
});
