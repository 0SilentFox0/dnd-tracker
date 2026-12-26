import { describe, expect, it } from 'vitest';

import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { CheckEffect, Effect } from '@/lib/utils/abilities/schema';
import { processTurnStart } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { enterChangedTurn } from '@/lib/utils/battle/turn/start/enter-turn';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const ctx = { round: 1, rng: () => 0.5, rules: DEFAULT_RULES, map: null };

const temp: Effect = { kind: 'tempHp', amount: 3 };

const mechanic = (effect: Effect = temp) =>
    resolved(
        { trigger: { event: 'turnStart' }, effects: [effect] },
        { type: 'mechanic', id: 'm' }
    );

const skill = resolved({
    trigger: { event: 'turnStart' },
    effects: [{ kind: 'tempHp', amount: 7 }],
});

const withMechanic = (id: string, effect?: Effect) =>
    makeParticipant({ id, abilities: [mechanic(effect), skill] });

const tempOf = (p: BattleParticipant) => p.combatStats.tempHp;

const swap = (order: BattleParticipant[]) =>
    enterChangedTurn({
        rules: DEFAULT_RULES,
        before: order,
        after: [order[1], order[0]],
        fromIndex: 0,
        toIndex: 0,
        round: 1,
        rng: () => 0.5,
    });

describe('fireFirstTurnMechanics', () => {
    it('runs only the mechanics of the first to act, once', () => {
        const order = [withMechanic('a'), withMechanic('b')];

        const first = fireFirstTurnMechanics(order, ctx);

        expect(first.participants.map(tempOf)).toEqual([3, 0]);
        expect(first.participants[0].battleData.mechanicsTurnRound).toBe(1);

        const again = fireFirstTurnMechanics(first.participants, ctx);

        expect(again.participants).toBe(first.participants);
    });

    it('leaves a battle without mechanics as it was', () => {
        const order = [makeParticipant({ id: 'a', abilities: [skill] })];

        expect(fireFirstTurnMechanics(order, ctx).participants).toBe(order);
    });
});

describe('the first turn after a reorder', () => {
    it('gives the new first one run, and none back to the former one', () => {
        const start = fireFirstTurnMechanics(
            [withMechanic('a'), withMechanic('b')],
            ctx
        ).participants;

        const swapped = swap(start);

        expect(swapped.participants.map(tempOf)).toEqual([3, 3]);

        const back = swap(swapped.participants);

        expect(back.participants).toEqual([
            swapped.participants[1],
            swapped.participants[0],
        ]);
    });

    it('the own turn of the former first runs skills but not mechanics again', () => {
        const [a] = fireFirstTurnMechanics([withMechanic('a')], ctx).participants;

        const own = processTurnStart(a, 1, [a], () => 0.5, null, DEFAULT_RULES);

        expect(own.participant.battleData.resolvedAbilities).toHaveLength(2);
        // temp HP does not stack: the skill's 7 replaces the mechanic's 3 only if it ran
        expect(tempOf(own.participant)).toBe(7);
        expect(own.abilityMessages).toHaveLength(1);
    });

    it('runs the mechanic of a later turn start', () => {
        // mechanics run after the skills, and temp HP does not stack: only a larger one shows
        const [a] = fireFirstTurnMechanics(
            [withMechanic('a', { kind: 'tempHp', amount: 9 })],
            ctx
        ).participants;

        const bare = { ...a, combatStats: { ...a.combatStats, tempHp: 0 } };

        const next = processTurnStart(
            bare,
            2,
            [bare],
            () => 0.5,
            null,
            DEFAULT_RULES
        );

        expect(next.abilityMessages).toHaveLength(2);
        expect(next.participant.battleData.mechanicsTurnRound).toBe(2);
    });

    it('passes on from a newcomer the mechanic halts', () => {
        const order = [
            makeParticipant({ id: 'a' }),
            withMechanic('b', { kind: 'forcedAction', action: 'halt' }),
        ];

        const res = swap([order[0], order[1]]);

        expect(res.participants[res.turnIndex].basicInfo.id).toBe('a');
        expect(res.turnIndex).toBe(1);
    });
});

const courage = (
    rolls: 'player' | 'auto',
    failure?: CheckEffect['success'][number]
) =>
    resolved(
        {
            trigger: { event: 'turnStart' },
            rolls,
            effects: [
                {
                    kind: 'check',
                    dice: '1d20',
                    atLeast: 15,
                    success: [temp],
                    ...(failure && { failure: [failure] }),
                } satisfies CheckEffect as unknown as Effect,
            ],
        },
        { type: 'mechanic', id: 'courage' }
    );

const queued = (p: BattleParticipant) =>
    p.battleData.pendingChecks?.length ?? 0;

describe('a check of the first to act', () => {
    it('waits for the roll, once per round for each of the two', () => {
        const order = ['a', 'b'].map((id) =>
            makeParticipant({ id, abilities: [courage('player')] })
        );

        const start = fireFirstTurnMechanics(order, ctx).participants;

        expect(start.map(queued)).toEqual([1, 0]);

        const swapped = swap(start);

        expect(swapped.participants.map(queued)).toEqual([1, 1]);

        const back = swap(swapped.participants).participants;

        expect(back.map(queued)).toEqual([1, 1]);

        const own = processTurnStart(
            back[0],
            1,
            back,
            () => 0.5,
            null,
            DEFAULT_RULES
        );

        expect(queued(own.participant)).toBe(1);
    });

    it('an automatic failure that halts passes the turn at once', () => {
        const order = [
            makeParticipant({ id: 'a' }),
            makeParticipant({
                id: 'b',
                abilities: [
                    courage('auto', { kind: 'forcedAction', action: 'halt' }),
                ],
            }),
        ];

        const res = swap(order);

        expect(res.turnIndex).toBe(1);
        expect(res.participants[0].battleData.forcedAction?.action).toBe('halt');
    });
});
