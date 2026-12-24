import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { importSpecs } from '@/scripts/shared/import-specs';

const ROOT = path.resolve(__dirname, '../../..');

const WFRP = 'systems/wfrp';

/** Path patterns of what leaves for its own module; the rest of the folder is the base */
const GROUPS: Record<string, readonly RegExp[]> = {
    creation: [
        /^(rules|hooks|ui)\/creation\//,
        /^server\/(draft\/|race-profile)/,
        /^api\/(draft|races)\./,
    ],
    magic: [
        /^(rules|server|hooks)\/magic\//,
        /^server\/battle\/(channel|dispel|malignant|sustain-zone)-/,
        /^server\/(known-spells-guard|utility-cast|participant\/learned-)/,
        /^ui\/(MagicTab|spells\/)/,
        /^ui\/battle\/(Cast|Channel|Dispel|Overcast|PrayerOvercast|SustainZone)/,
        /^api\/battle-magic\./,
    ],
};

/** Files that put the parts together: the entries, the lists of groups and the public surface */
const ASSEMBLY = [
    /^(index|meta)\.ts$/,
    /^(server|ui)\/index\.ts$/,
    /\/(groups\/.*|public\.ts)$/,
    /^rules\/(sections|rules-preset)\.ts$/,
];

/** Modules already cut out that a group takes from; its future `requires` */
const TAKES_FROM: Record<string, readonly string[]> = {
    creation: ['wfrpcareers'],
    magic: ['wfrpcareers'],
};

const groupOf = (file: string): string =>
    ASSEMBLY.some((re) => re.test(file))
        ? 'assembly'
        : (Object.keys(GROUPS).find((id) =>
              GROUPS[id].some((re) => re.test(file))
          ) ?? 'base');

const sources = fs
    .readdirSync(path.join(ROOT, WFRP), { recursive: true, encoding: 'utf8' })
    .map((f) => f.split(path.sep).join('/'))
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));

const known = new Set(sources);

const targetOf = (spec: string): string | undefined => {
    if (spec !== `@/${WFRP}` && !spec.startsWith(`@/${WFRP}/`)) return;

    const rel = spec.slice(`@/${WFRP}/`.length);

    return ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
        .map((ext) => (rel ? rel + ext : 'index.ts'))
        .find((f) => known.has(f));
};

const crossings = sources.flatMap((from) =>
    importSpecs(
        `${WFRP}/${from}`,
        fs.readFileSync(path.join(ROOT, WFRP, from), 'utf8')
    ).flatMap((spec) => {
        const to = targetOf(spec);

        return to && groupOf(to) !== groupOf(from)
            ? [{ from, to, pair: `${groupOf(from)} -> ${groupOf(to)}` }]
            : [];
    })
);

const listed = (keep: (pair: string) => boolean) =>
    crossings
        .filter(({ pair }) => keep(pair))
        .map(({ from, to, pair }) => `${pair}: ${from} imports ${to}`)
        .sort();

const fromModules = sources.flatMap((from) =>
    importSpecs(
        `${WFRP}/${from}`,
        fs.readFileSync(path.join(ROOT, WFRP, from), 'utf8')
    ).flatMap((spec) => {
        const id = /^@\/systems\/(wfrp\w+)/.exec(spec)?.[1];

        return id && !TAKES_FROM[groupOf(from)]?.includes(id)
            ? [`${from} imports ${spec}`]
            : [];
    })
);

describe('boundaries of the groups that leave the wfrp base', () => {
    it.each(Object.keys(GROUPS))('%s has files in the folder', (id) => {
        expect(sources.some((f) => groupOf(f) === id)).toBe(true);
    });

    it('the base imports no group and no assembly file', () => {
        expect(listed((pair) => pair.startsWith('base -> '))).toEqual([]);
    });

    it('a group takes nothing from another one', () => {
        expect(
            listed(
                (pair) =>
                    !/^(base|assembly) -> | -> base$/.test(pair)
            )
        ).toEqual([]);
    });

    it('a module that was cut out is read only by the groups that will require it', () => {
        expect(fromModules).toEqual([]);
    });
});
