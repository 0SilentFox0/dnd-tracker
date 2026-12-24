import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { choiceOf } from '@/lib/utils/battle/flows/spell-pick';
import { chosenSpellOnly } from '@/lib/utils/battle/spell/cast/effect-queries';
import { inlineSummonRequests } from '@/lib/utils/battle/spell/cast/summon-inline';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';

const minion = (name: string, count: number) => ({
    kind: 'summonInline' as const,
    name,
    size: 'medium' as const,
    ac: 13,
    hp: 20,
    count,
    upcastEvery: 1,
    duration: { rounds: 10 },
});

const animateDead: SpellEffect[] = [
    { kind: 'chooseOne', options: [minion('Skeleton', 1), minion('Zombie', 1)] },
];

const requests = (optionIndex: number | undefined, castLevel = 4) =>
    inlineSummonRequests({
        effects: chosenSpellOnly(animateDead, optionIndex),
        caster: makeParticipant({ id: 'c' }),
        rules: DEFAULT_RULES,
        spell: { id: 'ad', name: 'Animate Dead', level: 3 },
        castLevel,
        saveDc: 14,
        round: 1,
        castId: 'x',
    });

describe('chooseOne with summon and transform options', () => {
    it('summons only the chosen option, with upcast count', () => {
        const r = requests(1);

        expect(r).toHaveLength(1);
        expect(r[0].inline?.name).toBe('Zombie');
        expect(r[0].count).toBe(2);
    });

    it('multiplies the upcast step by upcastCount and passes speed', () => {
        const effects = chosenSpellOnly(
            [{ ...minion('Skeleton', 1), upcastCount: 2, speed: 30 }],
            undefined
        );

        const [r] = inlineSummonRequests({
            effects,
            caster: makeParticipant({ id: 'c' }),
            rules: DEFAULT_RULES,
            spell: { id: 'ad', name: 'Animate Dead', level: 3 },
            castLevel: 5,
            saveDc: 14,
            round: 1,
            castId: 'x',
        });

        expect(r.count).toBe(5);
        expect(r.inline?.speed).toBe(30);
    });

    it('rejects a speed that is not a multiple of 5', () => {
        const bad = SpellEffectSchema.safeParse({
            ...minion('Skeleton', 1),
            speed: 33,
        });

        expect(bad.success).toBe(false);
    });

    it('keeps top-level spell-only effects next to the chosen option', () => {
        const top = { kind: 'phantom' as const };

        const out = chosenSpellOnly([top, ...animateDead], 0);

        expect(out.map((e) => e.kind)).toEqual(['phantom', 'summonInline']);
    });

    it('drops a plain chosen option', () => {
        const out = chosenSpellOnly(
            [
                {
                    kind: 'chooseOne',
                    options: [
                        { kind: 'heal', amount: 5 },
                        { kind: 'heal', amount: 6 },
                    ],
                },
            ],
            1
        );

        expect(out).toEqual([]);
    });

    it('asks for a unit pick only on the transform option', () => {
        const effects = [
            {
                kind: 'chooseOne',
                options: [
                    { kind: 'heal', amount: 5 },
                    {
                        kind: 'transform',
                        pick: { creatureType: 'beast' },
                        revertAtZero: true,
                        duration: { rounds: 10 },
                    },
                ],
            },
        ] as SpellEffect[];

        expect(choiceOf(effects)).toEqual({
            kind: 'unit',
            effect: (effects[0] as { options: SpellEffect[] }).options[1],
            onOption: 1,
        });
    });

    it('schema accepts summonInline and transform options', () => {
        expect(SpellEffectSchema.safeParse(animateDead[0]).success).toBe(true);

        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: [
                    { kind: 'heal', amount: 5 },
                    {
                        kind: 'transform',
                        unitId: 'u',
                        revertAtZero: true,
                        duration: { rounds: 10 },
                    },
                ],
            }).success
        ).toBe(true);
    });

    it('keeps plain options expanding as before', () => {
        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: [
                    { kind: 'heal', amount: 5 },
                    { kind: 'heal', amount: 6 },
                ],
            }).success
        ).toBe(true);
    });
});
