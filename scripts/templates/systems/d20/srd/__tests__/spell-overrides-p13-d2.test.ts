import { describe, expect, it } from 'vitest';

import { SPELL_OVERRIDES } from '../overrides/spells';

import { inlineUnitRow } from '@/lib/utils/battle/summon/inline-summon';
import {
    type SpellEffect,
    SpellEffectSchema,
    type SummonInlineEffect,
} from '@/lib/utils/spells/model/schema';

const forms = (): SummonInlineEffect[] =>
    (
        SPELL_OVERRIDES['srd-2024_animate-objects']?.spellEffects?.find(
            (e: SpellEffect) => e.kind === 'chooseOne'
        ) as { options: SummonInlineEffect[] }
    ).options;

describe('p13 animate-objects (5.2 stat block)', () => {
    it('has three size options with the 5.2 hit points and AC 15', () => {
        expect(forms().map((f) => [f.size, f.hp, f.ac])).toEqual([
            ['medium', 10, 15],
            ['large', 20, 15],
            ['huge', 40, 15],
        ]);
    });

    it('slam bonus follows the spell attack; Large adds the spellcasting modifier to damage', () => {
        const [small, large, huge] = forms();

        expect(small.scaling?.attackBonus).toBe('spellAttack');
        expect(large.attacks?.[0].damageDice).toBe('2d6+3');
        expect(large.scaling?.damage).toContain('spell_mod');
        expect(huge.attacks?.[0].damageDice).toBe('2d12+3');
        expect(
            forms().every((f) => !f.multiattack && !f.scaling?.attacks)
        ).toBe(true);
    });

    it('count weights are 1 / 2 / 3', () => {
        expect(forms().map((f) => (f.count as { per?: number }).per)).toEqual([
            1, 2, 3,
        ]);
    });

    it('options satisfy the schema', () => {
        for (const f of forms())
            expect(
                SpellEffectSchema.safeParse({ ...f, duration: { rounds: 10 } })
                    .success
            ).toBe(true);
    });

    it('a Huge object takes a 3x3 footprint', () => {
        const huge = forms()[2];

        const row = inlineUnitRow(
            { name: huge.name, size: huge.size, ac: 15, hp: huge.hp } as never,
            'u',
            'c'
        );

        expect(row.gridSize).toBe(3);
    });
});

describe('p13 reverse-gravity (fall height input)', () => {
    const fx = () =>
        SPELL_OVERRIDES['srd-2024_reverse-gravity']?.spellEffects ?? [];

    it('offers a ceiling hit or open sky, and the return fall uses the cast roll', () => {
        const choose = fx().find(
            (e: SpellEffect) => e.kind === 'chooseOne'
        ) as {
            options: Array<{ kind: string }>;
        };

        expect(choose.options.map((o) => o.kind)).toEqual([
            'dealDamage',
            'note',
        ]);

        const grant = fx().find(
            (e: SpellEffect) => e.kind === 'grantAbility'
        ) as {
            ability: { effects: Array<{ amount: unknown }> };
        };

        expect(grant.ability.effects[0].amount).toEqual({ spellRoll: 100 });
    });

    it('rows satisfy the schema', () => {
        for (const e of fx())
            expect(SpellEffectSchema.safeParse(e).success).toBe(true);
    });
});
