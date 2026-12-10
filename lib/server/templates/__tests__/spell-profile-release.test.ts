import { describe, expect, it } from 'vitest';

import {
    planSpellProfileRelease,
    spellProfileHash,
} from '../spell-profile-release';

const p = (spellId: string, lore: unknown = 'a') => ({
    spellId,
    lore,
    facts: { tags: [] },
    gallery: ['x'],
});

const dbWith = (open: ReturnType<typeof p>[]) =>
    ({
        spellProfileRelease: {
            findMany: async () =>
                open.map((o) => ({ ...o, validFrom: 2 })),
        },
    }) as never;

describe('planSpellProfileRelease', () => {
    it('hash ignores key order', () => {
        expect(spellProfileHash({ ...p('u'), facts: { a: 1, b: 2 } })).toBe(
            spellProfileHash({ ...p('u'), facts: { b: 2, a: 1 } })
        );
    });

    it('plans inserts for new or changed and closes for changed or gone', async () => {
        const plan = await planSpellProfileRelease(
            dbWith([p('same'), p('changed', 'old'), p('gone')]),
            't',
            [p('same'), p('changed', 'new'), p('fresh')]
        );

        expect(plan.inserts.map((x) => x.spellId).sort()).toEqual([
            'changed',
            'fresh',
        ]);
        expect(plan.closes.sort()).toEqual(['changed', 'gone']);
        expect(plan.latest).toBe(2);
    });
});
