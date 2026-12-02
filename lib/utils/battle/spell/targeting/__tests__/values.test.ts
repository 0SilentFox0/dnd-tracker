import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const wfrpCaster = (wp: number) => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, wp },
            }),
        },
    };
};

const enemy = (range: number | { formula: string }): SpellTargeting => ({
    kind: 'enemy',
    range,
});

const area = (maxTargets: number | { formula: string }): SpellTargeting => ({
    kind: 'area',
    side: 'enemy',
    maxTargets,
});

describe('resolveTargeting', () => {
    it('evaluates a range formula with the caster characteristics', () => {
        const t = resolveTargeting(
            enemy({ formula: 'wp*3' }),
            wfrpCaster(42)
        );

        expect(t).toMatchObject({ kind: 'enemy', range: 126 });
    });

    it('clamps the range into its bounds', () => {
        const t = resolveTargeting(
            enemy({ formula: 'wp*7' }),
            wfrpCaster(100)
        );

        expect(t).toMatchObject({ range: 600 });
    });

    it('clamps maxTargets up to 1', () => {
        const t = resolveTargeting(area({ formula: 'wpb' }), wfrpCaster(9));

        expect(t).toMatchObject({ maxTargets: 1 });
    });

    it('uses the dice average, never a roll', () => {
        const t = resolveTargeting(
            area({ formula: '1d4+1' }),
            wfrpCaster(40)
        );

        expect(t).toMatchObject({ maxTargets: 3 });
    });

    it('falls back to the lower bound without a caster', () => {
        expect(
            resolveTargeting(enemy({ formula: 'wp*3' }), null)
        ).toMatchObject({ range: 5 });
        expect(resolveTargeting(area({ formula: 'wpb' }), undefined)).toMatchObject(
            { maxTargets: 1 }
        );
    });

    it('resolves template size and zone rounds', () => {
        const t = resolveTargeting(
            {
                kind: 'template',
                shape: 'circle',
                size: { formula: 'wp' },
                side: 'enemy',
                maxTargets: 5,
                zone: { rounds: { formula: 'wpb' } },
            },
            wfrpCaster(42)
        );

        expect(t).toMatchObject({
            kind: 'template',
            size: 42,
            zone: { rounds: 4 },
        });
    });

    it('returns numeric targeting unchanged', () => {
        const numeric: SpellTargeting = {
            kind: 'template',
            shape: 'cone',
            size: 30,
            side: 'all',
            maxTargets: 6,
            range: 60,
            zone: { rounds: 3, label: 'x' },
        };

        expect(resolveTargeting(numeric, wfrpCaster(40))).toEqual(numeric);
        expect(resolveTargeting({ kind: 'self' }, null)).toEqual({
            kind: 'self',
        });
    });
});
