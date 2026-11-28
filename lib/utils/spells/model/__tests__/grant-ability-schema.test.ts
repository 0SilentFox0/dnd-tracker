import { describe, expect, it } from 'vitest';

import {
    SpellDefinitionSchema,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';

const base = {
    dice: 0,
    cost: 'action',
    targeting: { kind: 'ally' },
    resolution: { kind: 'auto' },
    effects: [],
    raceModifiers: [],
};

const deathWard = {
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 80 },
    consumeOnUse: true,
    ability: {
        id: 'death-ward',
        name: 'Death Ward',
        trigger: { event: 'lethalDamage' },
        effects: [{ kind: 'heal', amount: 1, revive: true }],
    },
};

describe('grantAbility schema', () => {
    it('parses a Death Ward shaped effect', () => {
        expect(SpellEffectSchema.safeParse(deathWard).success).toBe(true);
    });

    it('parses inside a spell definition', () => {
        expect(
            SpellDefinitionSchema.safeParse({ ...base, effects: [deathWard] })
                .success
        ).toBe(true);
    });

    it('rejects an unknown target', () => {
        expect(
            SpellEffectSchema.safeParse({ ...deathWard, target: 'enemies' })
                .success
        ).toBe(false);
    });

    it('rejects a missing duration', () => {
        const { duration: _duration, ...rest } = deathWard;

        expect(SpellEffectSchema.safeParse(rest).success).toBe(false);
    });

    it('rejects a passive modifyStat on a baked stat', () => {
        expect(
            SpellEffectSchema.safeParse({
                ...deathWard,
                ability: {
                    id: 'tough',
                    name: 'Tough',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'modifyStat',
                            stat: 'maxHp',
                            amount: 5,
                            target: 'self',
                        },
                    ],
                },
            }).success
        ).toBe(false);
    });

    it.each(['speed', 'initiative'])(
        'rejects a passive modifyStat on timed baked stat %s',
        (stat) => {
            expect(
                SpellEffectSchema.safeParse({
                    ...deathWard,
                    ability: {
                        id: 'fast',
                        name: 'Fast',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'modifyStat',
                                stat,
                                flat: 10,
                                target: 'self',
                            },
                        ],
                    },
                }).success
            ).toBe(false);
        }
    );

    it('rejects a baked stat hidden inside chooseOne', () => {
        expect(
            SpellEffectSchema.safeParse({
                ...deathWard,
                ability: {
                    id: 'pick',
                    name: 'Pick',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'chooseOne',
                            options: [
                                { kind: 'modifyStat', stat: 'speed', flat: 5 },
                                { kind: 'heal', amount: 1 },
                            ],
                        },
                    ],
                },
            }).success
        ).toBe(false);
    });

    it('rejects useCasterDc when the granted ability has no save', () => {
        expect(
            SpellEffectSchema.safeParse({ ...deathWard, useCasterDc: true })
                .success
        ).toBe(false);
    });

    it('rejects a nested grantAbility inside the granted ability', () => {
        expect(
            SpellEffectSchema.safeParse({
                ...deathWard,
                ability: {
                    ...deathWard.ability,
                    effects: [deathWard],
                },
            }).success
        ).toBe(false);
    });

    it('still parses a spell without grantAbility', () => {
        expect(SpellDefinitionSchema.safeParse(base).success).toBe(true);
    });
});
