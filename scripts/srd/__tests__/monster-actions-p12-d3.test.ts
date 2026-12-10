import { describe, expect, it } from 'vitest';

import { MONSTER_ACTION_OVERRIDES } from '../overrides/monster-actions';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

type Leave = {
    kind: string;
    mode?: string;
    conditions?: string[];
    maxHeld?: number;
    regurgitate?: { damage: number; dc: number; feet: number };
    dot?: { tick?: string };
};

const leaves = (slug: string): Leave[] => {
    const walk = (list: unknown[]): Leave[] =>
        list.flatMap((e) => {
            const x = e as Leave & { then?: unknown[] };

            return x.kind === 'leaveMap' ? [x] : walk(x.then ?? []);
        });

    return walk(MONSTER_ACTION_OVERRIDES[slug].spellEffects ?? []);
};

const SWALLOWS: [string, number, number, number, number, number][] = [
    ['behir', 1, 30, 14, 10, 2],
    ['kraken', 4, 50, 25, 10, 1],
    ['purple-worm', 3, 30, 21, 5, 2],
    ['remorhaz', 2, 30, 15, 5, 2],
    ['tarrasque', 6, 60, 20, 10, 2],
];

describe('swallow rows carry regurgitate, capacity and conditions', () => {
    it.each(SWALLOWS)(
        '%s',
        (name, maxHeld, damage, dc, feet) => {
            const [first] = leaves(`srd-2024_${name}_swallow`);

            expect(first.maxHeld).toBe(maxHeld);
            expect(first.regurgitate).toEqual({ damage, dc, feet });
            expect(first.conditions).toContain('restrained');
        }
    );

    it('every spell effect still parses', () => {
        for (const [name] of SWALLOWS)
            for (const e of MONSTER_ACTION_OVERRIDES[`srd-2024_${name}_swallow`]
                .spellEffects ?? [])
                expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });

    it('kraken and cube only restrain, the rest also blind', () => {
        expect(leaves('srd-2024_kraken_swallow')[0].conditions).toEqual([
            'restrained',
        ]);
        expect(leaves('srd-2024_gelatinous-cube_engulf')[0].conditions).toEqual([
            'restrained',
        ]);
        expect(leaves('srd-2024_behir_swallow')[0].conditions).toEqual([
            'blinded',
            'restrained',
        ]);
        expect(leaves('srd-2024_shambling-mound_engulf')[0].conditions).toEqual([
            'blinded',
            'restrained',
        ]);
    });

    it('acid and fire tick on the host turn; the remorhaz holds only on the first effect', () => {
        const [acid, fire] = leaves('srd-2024_remorhaz_swallow');

        expect(acid.dot?.tick).toBe('sourceTurnStart');
        expect(fire.dot?.tick).toBe('sourceTurnStart');
        expect(fire.maxHeld).toBeUndefined();
        expect(leaves('srd-2024_gelatinous-cube_engulf')[0].dot?.tick).toBe(
            'sourceTurnStart'
        );
    });
});
