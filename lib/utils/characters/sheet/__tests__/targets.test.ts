import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { targetsLabel, targetsOf } from '@/lib/utils/characters/sheet/targets';

const withRanged = (flat: number) =>
    makeParticipant({
        id: 'a',
        abilities: [
            resolved({
                id: 'r',
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'maxTargets',
                        attackKind: 'ranged',
                        flat,
                    },
                ],
            } as never),
        ],
    });

describe('targetsOf', () => {
    it('adds rangedMax only when a ranged bonus exists', () => {
        expect(targetsOf(makeParticipant({ id: 'a' })).rangedMax).toBeUndefined();
        expect(targetsOf(withRanged(2)).rangedMax).toBe(
            (targetsOf(withRanged(2)).max ?? 1) + 2
        );
    });
});

describe('targetsLabel', () => {
    const ranged = (n: number) => `ranged ${n}`;

    it('shows the ranged maximum next to the plain one', () => {
        expect(targetsLabel({ min: 1, max: 1, rangedMax: 3 }, ranged)).toBe(
            '1 (ranged 3)'
        );
        expect(targetsLabel({ min: 1, max: 2 }, ranged)).toBe('1–2');
    });
});
