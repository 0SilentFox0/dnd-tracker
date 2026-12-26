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
            'prayer-of-healing',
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

    it('globe blocks level 5 and lower, rising with the slot, for allies in 10 ft', () => {
        const o = SPELL_OVERRIDES['srd-2024_globe-of-invulnerability'];

        expect(o.targeting).toMatchObject({
            kind: 'area',
            side: 'ally',
            range: 10,
        });
        expect(effectsOf('globe-of-invulnerability')).toContainEqual(
            expect.objectContaining({
                kind: 'flag',
                flag: 'spellImmunity',
                maxLevel: 5,
                upcastLevel: true,
            })
        );
    });

    it('prismatic-spray rolls one of seven rays per target on a Dex save', () => {
        const o = SPELL_OVERRIDES['srd-2024_prismatic-spray'];

        expect(o.resolution).toMatchObject({
            kind: 'save',
            ability: 'dexterity',
            onSuccess: 'half',
        });
        expect(o).toMatchObject({ dice: 12, dieSides: 6 });

        const [e] = effectsOf('prismatic-spray') as Array<{
            kind: string;
            perTarget: boolean;
            options: Array<{
                kind: string;
                damageType?: string;
                condition?: string;
            }>;
        }>;

        expect(e).toMatchObject({ kind: 'randomOf', perTarget: true });
        expect(e.options.at(-1)).toMatchObject({
            condition: 'blinded',
            saveEnds: {
                ability: 'wisdom',
                tally: {
                    successes: 1,
                    failures: 1,
                    onFail: [{ leaveMap: 'banish' }],
                },
            },
        });
        expect(e.options.map((x) => x.damageType ?? x.condition)).toEqual([
            'fire',
            'acid',
            'lightning',
            'poison',
            'cold',
            'restrained',
            'blinded',
        ]);
    });

    it('prayer-of-healing is a utility cast: short rest benefits, 2d8 without a modifier', () => {
        const o = SPELL_OVERRIDES['srd-2024_prayer-of-healing'];

        expect(o).toMatchObject({
            executionMode: 'utility',
            addAbilityMod: false,
        });
        expect(effectsOf('prayer-of-healing')).toEqual([
            {
                kind: 'sheetEffect',
                duration: { amount: 1, unit: 'day' },
                restBenefit: 'short',
                heal: '2d8',
                upcastHeal: '1d8',
            },
        ]);
    });
});
