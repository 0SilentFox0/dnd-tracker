import { describe, expect, it } from 'vitest';

import { makeParticipant, resolved } from './fixtures';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
import type { Ability } from '@/lib/utils/abilities/schema';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

const rung = (n: 1 | 2 | 3) => {
    const own = `rage-${n}`;

    const prev = `rage-${n - 1}`;

    return resolved(
        {
            trigger: { event: 'hit', role: 'attacker' },
            condition: {
                type: 'all',
                conditions: [
                    ...(n > 1
                        ? [
                              {
                                  type: 'hasMark' as const,
                                  who: 'self' as const,
                                  markId: prev,
                              },
                          ]
                        : []),
                    {
                        type: 'not' as const,
                        condition: {
                            type: 'hasMark' as const,
                            who: 'self' as const,
                            markId: own,
                        },
                    },
                ],
            },
            effects: [
                {
                    kind: 'mark',
                    markId: own,
                    duration: { rounds: 10 },
                    target: 'self',
                    positive: true,
                },
            ],
        } as Omit<Ability, 'id' | 'name'>,
        { id: `s${n}` }
    );
};

const tier2Bonus = resolved(
    {
        trigger: { event: 'passive' },
        condition: { type: 'hasMark', who: 'self', markId: 'rage-2' },
        effects: [{ kind: 'damageBonus', filter: { kind: 'melee' }, percent: 15 }],
    } as Omit<Ability, 'id' | 'name'>,
    { id: 'bonus' }
);

const hit = {
    type: 'hit',
    actorId: 'o',
    targetId: 't',
    attackKind: 'melee',
    damage: 5,
} as AbilityEvent;

const fire = (ps: ReturnType<typeof makeParticipant>[]) =>
    runAbilities(ps, hit, {
        rules: DEFAULT_RULES,
        round: 1,
        rng: () => 0,
    }).participants;

const marks = (ps: ReturnType<typeof makeParticipant>[]) => {
    const o = ps.find((p) => p.basicInfo.id === 'o');

    return [1, 2, 3].map((n) => countMarks(o, `rage-${n}`, 'o'));
};

describe('mark ladder (orc rage staircase)', () => {
    it('listed bottom-up every rung fires on a single event (do not rely on it)', () => {
        const ps = fire([
            makeParticipant({
                id: 'o',
                abilities: [rung(1), rung(2), rung(3)],
            }),
            makeParticipant({ id: 't' }),
        ]);

        expect(marks(ps)).toEqual([1, 1, 1]);
    });

    it('schema accepts the rung shape', () => {
        for (const n of [1, 2, 3] as const)
            expect(
                AbilitySchema.safeParse({ ...rung(n), id: 'a', name: 'x' })
                    .success
            ).toBe(true);
    });

    it('listed top-down it advances exactly one rung per event', () => {
        let ps = [
            makeParticipant({
                id: 'o',
                abilities: [rung(3), rung(2), rung(1), tier2Bonus],
            }),
            makeParticipant({ id: 't' }),
        ];

        const seen: number[][] = [];

        for (let i = 0; i < 5; i++) {
            ps = fire(ps);
            seen.push(marks(ps));
        }

        expect(seen).toEqual([
            [1, 0, 0],
            [1, 1, 0],
            [1, 1, 1],
            [1, 1, 1],
            [1, 1, 1],
        ]);
    });

    it('a passive conditioned on a rung mark turns on only once reached', () => {
        let ps = [
            makeParticipant({
                id: 'o',
                abilities: [rung(3), rung(2), rung(1), tier2Bonus],
            }),
            makeParticipant({ id: 't' }),
        ];

        const bonus = () =>
            collectModifiers(ps, 'o', { damage: { kind: 'melee' } }).percent;

        expect(bonus()).toBe(0);
        ps = fire(ps);
        expect(bonus()).toBe(0);
        ps = fire(ps);
        expect(bonus()).toBe(15);
    });
});
