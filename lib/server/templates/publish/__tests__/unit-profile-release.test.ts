import { describe, expect, it } from 'vitest';

import {
    planProfileRelease,
    profileHash,
} from '../unit-profile-release';

const p = (unitId: string, lore: unknown = 'a') => ({
    unitId,
    lore,
    facts: { tags: [] },
    gallery: ['x'],
});

const dbWith = (open: ReturnType<typeof p>[]) =>
    ({
        unitProfileRelease: {
            findMany: async () =>
                open.map((o) => ({ ...o, validFrom: 2 })),
        },
    }) as never;

describe('planProfileRelease', () => {
    it('hash ignores key order', () => {
        expect(profileHash({ ...p('u'), facts: { a: 1, b: 2 } })).toBe(
            profileHash({ ...p('u'), facts: { b: 2, a: 1 } })
        );
    });

    it('plans inserts for new or changed and closes for changed or gone', async () => {
        const plan = await planProfileRelease(
            dbWith([p('same'), p('changed', 'old'), p('gone')]),
            't',
            [p('same'), p('changed', 'new'), p('fresh')]
        );

        expect(plan.inserts.map((x) => x.unitId).sort()).toEqual([
            'changed',
            'fresh',
        ]);
        expect(plan.closes.sort()).toEqual(['changed', 'gone']);
        expect(plan.latest).toBe(2);
    });
});
