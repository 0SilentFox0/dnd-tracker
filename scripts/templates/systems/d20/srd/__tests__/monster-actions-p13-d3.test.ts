import { describe, expect, it } from 'vitest';

import { MONSTER_ACTION_OVERRIDES } from '../overrides/monster-actions';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const effects = (slug: string) =>
    (MONSTER_ACTION_OVERRIDES[slug].spellEffects ?? []) as Array<
        Record<string, unknown>
    >;

describe('P13 D3 monster rows', () => {
    const slugs = [
        'srd-2024_kraken_fling',
        'srd-2024_solar_radiant-teleport',
        'srd-2024_centaur-trooper_trampling-charge-recharge-5-6',
        'srd-2024_djinni_create-whirlwind',
    ];

    it('every effect parses', () => {
        for (const slug of slugs)
            for (const e of effects(slug))
                expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });

    it('kraken fling bursts on the aimed cell without hitting the thrown target twice', () => {
        expect(effects('srd-2024_kraken_fling')).toContainEqual(
            expect.objectContaining({
                kind: 'burst',
                centre: 'aim',
                excludeTargets: true,
                radiusFeet: 0,
            })
        );
    });

    it('solar teleports 60 ft then bursts around itself', () => {
        const list = effects('srd-2024_solar_radiant-teleport');

        expect(list[0]).toMatchObject({ kind: 'teleportSelf', feet: 60 });
        expect(list[1]).toMatchObject({
            kind: 'burst',
            centre: 'self',
            radiusFeet: 10,
        });
    });

    it('centaur charges along a 50 ft line against Medium or smaller', () => {
        const row =
            MONSTER_ACTION_OVERRIDES[
                'srd-2024_centaur-trooper_trampling-charge-recharge-5-6'
            ];

        expect(row.targeting).toMatchObject({ shape: 'line', size: 50 });
        expect(row.filter).toEqual({ sizes: { max: 'medium' } });
        expect(
            effects('srd-2024_centaur-trooper_trampling-charge-recharge-5-6')
        ).toContainEqual({
            kind: 'moveSelf',
            to: 'aimEnd',
        });
    });

    it('djinni whirlwind carries its captives', () => {
        const row =
            MONSTER_ACTION_OVERRIDES['srd-2024_djinni_create-whirlwind'];

        expect(
            (row.targeting as { zone?: { move?: { carry?: boolean } } }).zone
                ?.move?.carry
        ).toBe(true);
    });
});
