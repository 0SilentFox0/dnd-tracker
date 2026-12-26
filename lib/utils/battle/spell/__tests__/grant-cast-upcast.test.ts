import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { withInlineDefinition } from '@/lib/utils/battle/spell/source/inline-grant';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type GrantCastEffect,
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const grant = (
    label: string,
    cast: Partial<GrantCastEffect['cast']> = {}
): GrantCastEffect => ({
    kind: 'grantCast',
    label,
    cost: 'action',
    duration: { rounds: 10 },
    cast: {
        targeting: { kind: 'enemy', range: 5 },
        resolution: { kind: 'attack' },
        dice: 3,
        dieSides: 6,
        effects: [
            { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
        ],
        ...cast,
    },
});

const run = (
    effects: SpellEffect[],
    over: {
        level: number;
        castLevel: number;
        heroLevel?: number;
        option?: number;
        own?: Partial<CastableSpell['definition']>;
    }
) => {
    const base = makeParticipant({ id: 'c', level: over.heroLevel });

    const c: BattleParticipant = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { [over.castLevel]: { max: 1, current: 1 } },
        },
    };

    const spell: CastableSpell = {
        id: 'sp',
        name: 'sp',
        level: over.level,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: { kind: 'self' },
            resolution: { kind: 'auto' },
            effects,
            raceModifiers: [],
            ...over.own,
        },
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: [],
        allParticipants: [c],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.5,
        castLevel: over.castLevel,
        slotKey: over.level === 0 ? undefined : String(over.castLevel),
        ...(over.option !== undefined && { optionIndex: over.option }),
    });

    return (
        r.allParticipantsUpdated?.find((p) => p.basicInfo.id === 'c')
            ?.spellcasting.grants ?? []
    );
};

describe('grantCast upcast, cantrip tiers and choice', () => {
    it('upcastDice adds dice per slot level above the spell level', () => {
        const effects = [grant('Blade', { upcastDice: 1 })];

        expect(
            run(effects, { level: 2, castLevel: 4 })[0].inline?.dice
        ).toBe(5);
        expect(
            run(effects, { level: 2, castLevel: 2 })[0].inline?.dice
        ).toBe(3);
    });

    it('a repeat of the own dice of the spell grows as the spell does', () => {
        const own = { dice: 3, dieSides: 6 as const, upcastDice: 1 };

        const diceAt = (
            castLevel: number,
            effect: GrantCastEffect,
            spell: typeof own | { dice: number; dieSides: 6 } = own
        ) => run([effect], { level: 3, castLevel, own: spell })[0].inline?.dice;

        expect(diceAt(3, grant('Repeat'))).toBe(3);
        expect(diceAt(5, grant('Repeat'))).toBe(5);
        expect(diceAt(5, grant('Repeat', { upcastDice: 2 }))).toBe(7);
        expect(diceAt(5, grant('Other dice', { dice: 1 }))).toBe(1);
        expect(diceAt(5, grant('Other die', { dieSides: 8 }))).toBe(3);
        expect(
            diceAt(5, grant('Repeat'), { dice: 3, dieSides: 6 })
        ).toBe(3);
    });

    it('the granted attack rolls the scaled dice', () => {
        const [g] = run([grant('Blade', { upcastDice: 1 })], {
            level: 2,
            castLevel: 4,
        });

        const def = withInlineDefinition(
            { id: 'sp', name: 'sp', level: 2, groupId: null, definition: {} as never },
            g
        ).definition;

        expect(def.dice).toBe(5);
        expect(def.fixedDice).toBe(true);
    });

    it('cantripScaling multiplies the dice by the caster tier', () => {
        const effects = [
            grant('Hurl', { dice: 1, dieSides: 8, cantripScaling: true }),
        ];

        const dice = (heroLevel: number) =>
            run(effects, { level: 0, castLevel: 0, heroLevel })[0].inline
                ?.dice;

        expect(dice(1)).toBe(1);
        expect(dice(5)).toBe(2);
        expect(dice(11)).toBe(3);
        expect(dice(17)).toBe(4);
    });

    it('a grant without the new fields stays as authored', () => {
        const g = grant('Plain');

        expect(run([g], { level: 2, castLevel: 5 })[0].inline).toEqual(g.cast);
    });

    it('chooseOne grants only the chosen grantCast option', () => {
        const effects: SpellEffect[] = [
            {
                kind: 'chooseOne',
                options: [grant('Cold'), grant('Fire')],
            },
        ];

        expect(
            run(effects, { level: 5, castLevel: 5, option: 1 }).map(
                (g) => g.label
            )
        ).toEqual(['Fire']);
        expect(
            run(effects, { level: 5, castLevel: 5, option: 0 }).map(
                (g) => g.label
            )
        ).toEqual(['Cold']);
    });

    it('chooseOne accepts 12 options and rejects 13', () => {
        const options = (n: number) =>
            Array.from({ length: n }, (_, i) => grant(`o${i}`));

        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: options(12),
            }).success
        ).toBe(true);
        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: options(13),
            }).success
        ).toBe(false);
    });

    it('upcastDice and cantripScaling are validated', () => {
        const ok = (cast: object) =>
            SpellEffectSchema.safeParse({
                ...grant('x'),
                cast: { ...grant('x').cast, ...cast },
            }).success;

        expect(ok({ upcastDice: 2 })).toBe(true);
        expect(ok({ upcastDice: 0 })).toBe(false);
        expect(ok({ cantripScaling: true })).toBe(true);
        expect(ok({ cantripScaling: false })).toBe(false);
    });
});
