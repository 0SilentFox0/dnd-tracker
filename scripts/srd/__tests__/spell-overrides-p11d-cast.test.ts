import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const effectsOf = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600)
        ?.spellEffects ?? [];

describe('p11d attack and cast data', () => {
    it('rows satisfy the effect schema', () => {
        for (const slug of [
            'shocking-grasp',
            'slow',
            'true-strike',
            'globe-of-invulnerability',
            'prismatic-spray',
        ])
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('shocking-grasp damages and blocks opportunity attacks', () => {
        expect(effectsOf('shocking-grasp')).toEqual([
            expect.objectContaining({ kind: 'dealDamage' }),
            expect.objectContaining({
                kind: 'applyCondition',
                condition: 'no_free_attacks',
            }),
        ]);
    });

    it('slow carries a 25% somatic spell failure', () => {
        const grant = effectsOf('slow')[0] as {
            modifiers: Array<{ flag?: string }>;
        };

        expect(grant.modifiers).toContainEqual({
            kind: 'flag',
            flag: 'spellFailure',
            percent: 25,
            somaticOnly: true,
        });
    });

    it('true-strike offers radiant or normal damage, radiant extra dice either way', () => {
        const [choice] = effectsOf('true-strike') as Array<{
            options: Array<Record<string, unknown>>;
        }>;

        expect(choice.options).toHaveLength(2);
        expect(choice.options[0]).toMatchObject({ damageType: 'radiant' });
        expect(choice.options[1]).not.toHaveProperty('damageType');

        for (const o of choice.options)
            expect(o).toMatchObject({
                extraDice: ['', '1d6', '2d6', '3d6'],
                extraDamageType: 'radiant',
            });
    });
});
