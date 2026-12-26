import { describe, expect, it } from 'vitest';

import { fixedTeleportFeet } from '../effect-queries';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { SummonSchema } from '@/lib/utils/abilities/schema/effects/summon';
import { freezeSummonCount } from '@/lib/utils/battle/spell/cast/hit/effects';
import { castTeleportFeet } from '@/lib/utils/battle/spell/cast/movement/teleport-feet';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { SpellTargetingSchema } from '@/lib/utils/spells/model/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const caster = (() => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, wp: 40 },
            }),
        },
    };
})();

const teleport = (feet?: number | { cast: string }) =>
    ({ kind: 'teleportSelf', ...(feet !== undefined && { feet }) }) as const;

describe('cast-time SL in teleport feet', () => {
    it('freezes (wpb+sl)*3 with the cast SL', () => {
        expect(
            castTeleportFeet(teleport({ cast: '(wpb+sl)*3' }), caster, 2)
        ).toBe(18);
    });

    it('clamps to 1000', () => {
        expect(castTeleportFeet(teleport({ cast: 'wpb*1000' }), caster, 0)).toBe(
            1000
        );
    });

    it('keeps numeric and missing feet as before', () => {
        expect(castTeleportFeet(teleport(30), caster, 5)).toBe(30);
        expect(castTeleportFeet(teleport(), caster, 5)).toBeUndefined();
        expect(fixedTeleportFeet(teleport(30))).toBe(30);
    });

    it('has no known range before the roll when feet is a cast value', () => {
        expect(fixedTeleportFeet(teleport({ cast: 'wp*3' }))).toBeUndefined();
    });
});

describe('cast-time SL in summon count', () => {
    const summon = (count?: number | { cast: string }) =>
        ({
            kind: 'summon',
            unitId: 'u',
            ...(count !== undefined && { count }),
        }) as Effect;

    const countOf = (e: Effect) => (e as { count?: unknown }).count;

    it('grave-rising 1+sl+floor(sl/2): SL 4 gives 7', () => {
        const e = freezeSummonCount(
            summon({ cast: '1+sl+floor(sl/2)' }),
            caster,
            4
        );

        expect(countOf(e)).toBe(7);
    });

    it('clamps to 10 at SL 9', () => {
        const e = freezeSummonCount(
            summon({ cast: '1+sl+floor(sl/2)' }),
            caster,
            9
        );

        expect(countOf(e)).toBe(10);
    });

    it('leaves a numeric count untouched', () => {
        const e = summon(3);

        expect(freezeSummonCount(e, caster, 9)).toBe(e);
    });

    it('schema takes a number or a cast count', () => {
        const base = { kind: 'summon', unitId: 'u' };

        expect(SummonSchema.safeParse({ ...base, count: 3 }).success).toBe(true);
        expect(
            SummonSchema.safeParse({ ...base, count: { cast: 'wpb+sl' } }).success
        ).toBe(true);
        expect(SummonSchema.safeParse({ ...base, count: 11 }).success).toBe(
            false
        );
    });
});

describe('cast value in targeting maxTargets', () => {
    const area = (maxTargets: unknown) =>
        SpellTargetingSchema.safeParse({
            kind: 'area',
            side: 'enemy',
            maxTargets,
        });

    it('schema accepts numbers, formulas and cast values', () => {
        expect(area(3).success).toBe(true);
        expect(area({ formula: 'wpb' }).success).toBe(true);
        expect(area({ cast: 'wpb+sl' }).success).toBe(true);
    });

    it('resolves a cast value with sl 0 and clamps to the bounds', () => {
        const t = SpellTargetingSchema.parse({
            kind: 'area',
            side: 'enemy',
            maxTargets: { cast: 'wpb+sl+30' },
        });

        expect(resolveTargeting(t, caster)).toMatchObject({ maxTargets: 20 });

        const plain = SpellTargetingSchema.parse({
            kind: 'area',
            side: 'enemy',
            maxTargets: 3,
        });

        expect(resolveTargeting(plain, caster)).toMatchObject({ maxTargets: 3 });
    });
});
