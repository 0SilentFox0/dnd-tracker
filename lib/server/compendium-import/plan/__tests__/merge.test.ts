import { describe, expect, it } from 'vitest';

import { stableJson } from '../identity';

import { reconcile } from '@/lib/server/compendium-import/plan/merge';
import type { ExistingEntry } from '@/lib/server/compendium-import/plan/types';
import type { AdaptedEntry } from '@/lib/server/compendium-import/types';
import {
    mulberry32,
    pick,
    randInt,
    type Rng,
} from '@/lib/utils/common/rng';
import type { JsonRecord } from '@/lib/utils/compendium-import/parse';

function merge(
    local: JsonRecord,
    baseline: JsonRecord,
    incoming: JsonRecord,
    overwrite = false
) {
    const entry = { key: 'k', issues: [] } as unknown as AdaptedEntry;

    const existing = {
        key: 'k',
        localId: 'l',
        body: local,
        baseline,
    } satisfies ExistingEntry;

    const body = reconcile(
        structuredClone(incoming),
        structuredClone(existing),
        entry,
        overwrite
    );

    return { body, conflicts: entry.issues.map((i) => i.path.slice(2)) };
}

type Make = (rng: Rng, tag: string, depth: number) => unknown;

const lists = (rng: Rng, tag: string, depth: number): JsonRecord =>
    depth > 1
        ? {}
        : Object.fromEntries(
              Object.entries(KINDS)
                  .filter(() => rng() < 0.4)
                  .map(([kind, make]) => [
                      kind,
                      Array.from({ length: randInt(rng, 3) }, (_, i) =>
                          make(rng, `${tag}.${i}`, depth + 1)
                      ),
                  ])
          );

const KINDS: Record<string, Make> = {
    withId: (rng, tag, depth) => ({ id: tag, ...lists(rng, tag, depth) }),
    withSlug: (rng, tag, depth) => ({ slug: tag, ...lists(rng, tag, depth) }),
    withName: (rng, tag, depth) => ({ name: tag, ...lists(rng, tag, depth) }),
    bare: (rng, tag) => ({ dice: tag, flat: randInt(rng, 9) }),
    text: (_rng, tag) => tag,
};

/** Rows of the DM at random depth; returns the marks they carry */
function addRows(rng: Rng, body: JsonRecord, mark: string): string[] {
    const marks: string[] = [];

    const walk = (value: unknown, depth: number) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return;

        for (const [kind, rows] of Object.entries(value))
            if (Array.isArray(rows)) {
                rows.forEach((row) => walk(row, depth + 1));

                if (rng() < 0.5)
                    for (let n = randInt(rng, 3); n >= 0; n--) {
                        const tag = `${mark}${marks.length}!`;

                        marks.push(tag);
                        rows.push(KINDS[kind](rng, tag, 2));
                    }
            }
    };

    walk(body, 0);

    return marks;
}

function changeSource(rng: Rng, body: JsonRecord): JsonRecord {
    const next = structuredClone(body);

    for (const kind of Object.keys(next)) {
        const rows = next[kind] as unknown[];

        const how = pick(rng, ['same', 'add', 'cut', 'drop'] as const);

        if (how === 'add') rows.push(KINDS[kind](rng, `new-${kind}`, 1));

        if (how === 'cut') rows.shift();

        if (how === 'drop') delete next[kind];
    }

    return next;
}

const SEEDS = Array.from({ length: 400 }, (_, seed) => seed);

describe('rows of any shape', () => {
    const start = (seed: number) => {
        const rng = mulberry32(seed);

        const source: JsonRecord = Object.fromEntries(
            Object.entries(KINDS).map(([kind, make]) => [
                kind,
                Array.from({ length: randInt(rng, 3) }, (_, i) =>
                    make(rng, `${kind}.${i}`, 0)
                ),
            ])
        );

        const local = structuredClone(source);

        return { rng, source, local, marks: addRows(rng, local, 'dm') };
    };

    it('an unchanged source leaves the local value as it is', () => {
        for (const seed of SEEDS) {
            const { source, local } = start(seed);

            expect(merge(local, source, source).body, `seed ${seed}`).toEqual(
                local
            );
        }
    });

    it('a changed source loses no row of the DM', () => {
        for (const seed of SEEDS) {
            const { rng, source, local, marks } = start(seed);

            const next = changeSource(rng, source);

            const after = stableJson({
                ...local,
                ...merge(local, source, next).body,
            });

            expect(
                marks.filter((mark) => !after.includes(mark)),
                `seed ${seed}`
            ).toEqual([]);
        }
    });

    it('a changed source is taken wherever no conflict is reported', () => {
        for (const seed of SEEDS) {
            const { rng, source } = start(seed);

            const next = changeSource(rng, source);

            const { body, conflicts } = merge(source, source, next);

            expect(conflicts, `seed ${seed}`).toEqual([]);

            const { withId: _kept, ...rest } = next;

            expect(body, `seed ${seed}`).toMatchObject(rest);
        }
    });
});

describe('the same id on both sides', () => {
    const row = (name: string) => ({ id: 'bite', name });

    it('a row the DM added under an id the source now brings is a conflict', () => {
        const { body, conflicts } = merge(
            { rows: [row('Mine')] },
            { rows: [] },
            { rows: [row('Theirs')] }
        );

        expect(conflicts).toEqual(['rows']);
        expect(body.rows).toEqual([row('Mine')]);
    });

    it('two rows may share an id', () => {
        const source = { rows: [row('First'), row('Second')] };

        const local = { rows: [...source.rows, row('Mine')] };

        expect(merge(local, source, source)).toEqual({
            body: local,
            conflicts: [],
        });
        expect(
            merge(local, source, { rows: [row('First'), row('Better')] }).body
        ).toEqual({ rows: [row('First'), row('Better'), row('Mine')] });
    });

    it('rows of the DM without an id stay among rows that have one', () => {
        const rows = [{ note: 'a' }, { note: 'b' }];

        expect(
            merge(
                { rows: [row('Old'), ...rows] },
                { rows: [row('Old')] },
                { rows: [row('New')] }
            )
        ).toEqual({ body: { rows: [row('New'), ...rows] }, conflicts: [] });
    });

    it('a list that gains ids in the source does not double its rows', () => {
        expect(
            merge(
                { rows: [{ name: 'Old' }] },
                { rows: [{ name: 'Old' }] },
                { rows: [row('Old')] }
            )
        ).toEqual({ body: { rows: [row('Old')] }, conflicts: [] });
    });
});

describe('an uploaded picture on a page', () => {
    const image = (src?: string) => ({
        type: 'image',
        attrs: { mediaId: 'm', ...(src && { src }) },
    });

    const text = (value: string) => ({ type: 'text', text: value });

    it('is no change of the DM and keeps its address', () => {
        const local = { content: [image('/a.webp'), text('Old')] };

        const baseline = { content: [image(), text('Old')] };

        expect(merge(local, baseline, baseline)).toEqual({
            body: local,
            conflicts: [],
        });
        expect(
            merge(local, baseline, { content: [image(), text('New')] })
        ).toEqual({
            body: { content: [image('/a.webp'), text('New')] },
            conflicts: [],
        });
    });
});
