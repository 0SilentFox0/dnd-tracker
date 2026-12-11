import { describe, expect, it } from 'vitest';

import { RACES } from '../races';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const elves = RACES.find((r) => r.key === 'dark-elves');

const sacrifice = (i: number) => elves?.levels[i];

const hero = (i: number, hp = 100) =>
    makeParticipant({
        id: 'hero',
        hp,
        maxHp: 100,
        abilities: (sacrifice(i)?.abilities ?? []).map((a) =>
            resolved(a, { id: sacrifice(i)?.key ?? 's' })
        ),
    });

const use = (ps: ReturnType<typeof hero>[]) =>
    runAbilities(
        ps,
        {
            type: 'bonusAction',
            actorId: 'hero',
            abilityKey: ps[0].battleData.resolvedAbilities[0].key,
        },
        { rules: DEFAULT_RULES, round: 1, rng: () => 0 }
    ).participants;

const bonus = (
    ps: ReturnType<typeof hero>[],
    kind: 'melee' | 'ranged' | 'magic'
) => collectModifiers(ps, 'hero', { damage: { kind } }).percent;

describe('dark elves Blood Sacrifice', () => {
    it('has three schema-valid levels and no leftover Bloodlust', () => {
        expect(elves?.levels).toHaveLength(3);

        for (const skill of [...(elves?.levels ?? []), elves?.ultimate])
            for (const a of skill?.abilities ?? []) {
                expect(AbilitySchema.safeParse(a).success, a.id).toBe(true);
                expect(a.id).not.toContain('bloodlust');
            }
    });

    it.each([
        [0, 15],
        [1, 20],
        [2, 25],
    ])(
        'level %i: costs 10 percent of max HP and grants %i percent to every damage kind',
        (i, percent) => {
            const ps = use([hero(i)]);

            expect(ps[0].combatStats.currentHp).toBe(90);

            for (const kind of ['melee', 'ranged', 'magic'] as const)
                expect(bonus(ps, kind)).toBe(percent);
        }
    );

    it('does nothing below 11% HP, so it cannot kill the hero', () => {
        const ps = use([hero(2, 10)]);

        expect(ps[0].combatStats.currentHp).toBe(10);
        expect(bonus(ps, 'magic')).toBe(0);
        expect(use([hero(2, 11)])[0].combatStats.currentHp).toBe(1);
    });

    it('the cost is a flat 10% of max HP regardless of current HP', () => {
        expect(use([hero(0, 40)])[0].combatStats.currentHp).toBe(30);
    });

    it('only the advanced and expert levels carry the ally offering', () => {
        expect(sacrifice(0)?.abilities).toHaveLength(1);

        for (const i of [1, 2]) {
            const offering = sacrifice(i)?.abilities[1];

            expect(offering?.targetSide).toBe('ally');
            expect(offering?.id).toContain('blood-offering');
        }
    });

    it.each([
        [1, 35],
        [2, 45],
    ])(
        'level %i offering kills the chosen ally at once and grants %i percent, stronger than the sacrifice',
        (i, percent) => {
            const offeringKey = `skill:${sacrifice(i)?.key}:dark-elves-blood-offering-${i === 1 ? 'advanced' : 'expert'}`;

            const mate = makeParticipant({ id: 'mate', hp: 30, maxHp: 30 });

            const ps = runAbilities(
                [hero(i), mate],
                {
                    type: 'bonusAction',
                    actorId: 'hero',
                    abilityKey: offeringKey,
                    targetIds: ['mate'],
                },
                { rules: DEFAULT_RULES, round: 1, rng: () => 0 }
            ).participants;

            expect(ps[1].combatStats.currentHp).toBe(0);
            expect(ps[0].combatStats.currentHp).toBe(100);

            for (const kind of ['melee', 'ranged', 'magic'] as const)
                expect(bonus(ps, kind)).toBe(percent);

            expect(percent).toBeGreaterThan(bonus(use([hero(i)]), 'melee'));
        }
    );

    it('the racial fighting style no longer penalises spells', () => {
        const style = elves?.passive.trait.find(
            (a) => a.id === 'dark-elves-fighting-style'
        );

        const ps = [
            makeParticipant({
                id: 'hero',
                abilities: style ? [resolved(style)] : [],
            }),
        ];

        expect(bonus(ps, 'magic')).toBe(0);
        expect(bonus(ps, 'melee')).toBe(15);
    });
});
