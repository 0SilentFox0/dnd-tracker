import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    D6POOL_EXTENDED,
    d6poolWith,
} from '@/lib/__tests__/fixtures/d6pool/extended';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    budgetsLeft,
    economyOf,
    spendOwnAction,
} from '@/lib/utils/battle/economy/access';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { payMove } from '@/lib/utils/battle/economy/move';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import { remainingMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { resetTurnFlags } from '@/lib/utils/battle/turn/start/turn-flags';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const base = vi.hoisted(() => ({
    system: undefined as ResolvedRuleSystem | undefined,
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => base.system ?? D6POOL_EXTENDED,
}));

/** The campaign has no action section of its own */
const rules = DEFAULT_RULES;

const ATTACK: ActionCost = { kind: 'main', use: 'attack' };

const MOVE: ActionCost = { kind: 'main', use: 'move' };

const economy = () => economyOf(rules);

const fresh = () => makeParticipant({ id: 'a' });

const main = (p: BattleParticipant) => budgetsLeft(p, rules)[0].left;

const reset = (extra: number, take: number) =>
    economy().reset(fresh(), { rules, lost: [], extra, take });

/** Six cells bought, three walked */
const walked = (granted = 0): BattleParticipant => {
    const bought = spendOwnAction(fresh(), MOVE, rules);

    return {
        ...bought,
        battleData: {
            ...bought.battleData,
            movementUsed: 3,
            extraMovement: granted,
        },
    };
};

describe("the base's own actions", () => {
    it('play without a section of the campaign', () => {
        expect(main(fresh())).toBe(2);
    });

    it('refuse an act of two after an act of one', () => {
        const p = economy().spend(fresh(), ATTACK, rules);

        expect(
            economy().blocker(
                p,
                { kind: 'main', use: 'ability', amount: 2 },
                rules
            )
        ).toEqual({ code: 'short', need: 2, left: 1 });
    });
});

describe('actions taken as the turn starts', () => {
    it.each([
        [1, 1],
        [5, 0],
    ])('take %i leaves %i and keeps the reaction', (take, left) => {
        const p = reset(0, take);

        expect(main(p)).toBe(left);
        expect(p.actionFlags.hasUsedReaction).toBe(false);
    });

    it('comes after an extra action', () => {
        expect(main(reset(1, 1))).toBe(2);
    });

    it('is the lost action of the system turn', () => {
        const p = coreEconomy.reset(fresh(), {
            rules,
            lost: [],
            extra: 0,
            take: 1,
        });

        expect(p.actionFlags.hasUsedAction).toBe(true);
    });

    it('takes the pooled action of the system turn first', () => {
        const p = coreEconomy.reset(fresh(), {
            rules,
            lost: [],
            extra: 1,
            take: 1,
        });

        expect(coreEconomy.left(p)[0].left).toBe(1);
    });

    it('does not give back a lost action of the system turn', () => {
        const p = coreEconomy.reset(fresh(), {
            rules,
            lost: ['main'],
            extra: 1,
            take: 1,
        });

        expect(coreEconomy.left(p)[0].left).toBe(0);
    });

    it('asks the system how many the participant loses', () => {
        const p = fresh();

        const slowed = {
            ...p,
            battleData: {
                ...p.battleData,
                system: { key: 'd6pool', data: { pool: 1, lost: 1 } },
            },
        };

        const { participant } = resetTurnFlags(
            slowed,
            slowed,
            [slowed],
            () => 0.5,
            rules
        );

        expect(main(participant)).toBe(1);
    });
});

describe('the rest of a move', () => {
    it('closes after another act, and a new move gives a whole speed', () => {
        const p = spendOwnAction(walked(), ATTACK, rules);

        expect(remainingMovement(p, rules)).toBe(0);
        expect(p.battleData.movementUsed).toBe(3);

        const again = economy().spend(economy().grant(p, 1), MOVE, rules);

        expect(remainingMovement(again, rules)).toBe(6);
    });

    it('leaves granted movement', () => {
        const p = spendOwnAction(walked(2), ATTACK, rules);

        expect(remainingMovement(p, rules)).toBe(2);
    });

    /** One more paid act, paid for by an extra action */
    const strike = (p: BattleParticipant) =>
        spendOwnAction(economy().grant(p, 1), ATTACK, rules);

    const buy = (p: BattleParticipant) =>
        economy().spend(economy().grant(p, 1), MOVE, rules);

    const granted = (p: BattleParticipant, cells: number) => ({
        ...p,
        battleData: {
            ...p.battleData,
            extraMovement: (p.battleData.extraMovement ?? 0) + cells,
        },
    });

    it('closes once however many acts follow', () => {
        const before = walked(2);

        expect(remainingMovement(before, rules)).toBe(5);

        const first = strike(before);

        const second = strike(first);

        expect(remainingMovement(first, rules)).toBe(2);
        expect(remainingMovement(second, rules)).toBe(2);
        expect(second.battleData.movementUsed).toBe(3);
    });

    it('gives a whole speed and the grant to a move bought after two acts', () => {
        const p = buy(strike(strike(walked(2))));

        expect(remainingMovement(p, rules)).toBe(8);
        expect(remainingMovement(strike(p), rules)).toBe(2);
    });

    it('keeps a grant received after the first act', () => {
        const p = strike(granted(strike(walked()), 2));

        expect(remainingMovement(p, rules)).toBe(2);
    });

    it('is forgotten as a new turn starts', () => {
        const closed = strike(walked());

        const next = economy().reset(
            { ...closed, battleData: resetTurnState(closed, { rules }) },
            { rules, lost: [], extra: 0, take: 0 }
        );

        expect(next.battleData.closedMoves).toBeUndefined();

        const bought = buy(next);

        expect(remainingMovement(bought, rules)).toBe(6);
        expect(remainingMovement(strike(bought), rules)).toBe(0);
    });

    const walk = (p: BattleParticipant, cells: number) => ({
        ...p,
        battleData: {
            ...p.battleData,
            movementUsed: (p.battleData.movementUsed ?? 0) + cells,
        },
    });

    const act = (p: BattleParticipant, cost: ActionCost) =>
        spendOwnAction(economy().grant(p, 1), cost, rules);

    it.each([
        [2, 0],
        [1, 1],
    ])(
        'counts %i granted cells walked before a purchase against no bought one',
        (early, left) => {
            const moved = walk(act(granted(fresh(), 2), ATTACK), early);

            const p = act(walk(act(moved, MOVE), 3), ATTACK);

            expect(remainingMovement(p, rules)).toBe(left);
        }
    );

    it('keeps the mark of the first of two moves bought in a row', () => {
        const moved = walk(granted(fresh(), 2), 1);

        const p = act(walk(act(act(moved, MOVE), MOVE), 3), ATTACK);

        expect(remainingMovement(p, rules)).toBe(1);
    });

    it('marks a move bought by walking where the granted cells end', () => {
        const p = payMove(walk(granted(fresh(), 2), 5), rules);

        expect(remainingMovement(p, rules)).toBe(3);
        expect(remainingMovement(act(p, ATTACK), rules)).toBe(0);
    });

    it('starts a new mark once the bought cells are walked out', () => {
        const spent = walk(act(granted(fresh(), 2), MOVE), 8);

        const p = act(walk(act(spent, MOVE), 3), ATTACK);

        expect(remainingMovement(p, rules)).toBe(0);
    });

    it('stays after a reaction', () => {
        const p = spendOwnAction(walked(), { kind: 'reaction' }, rules);

        expect(remainingMovement(p, rules)).toBe(3);
    });

    it('stays where the base keeps it', () => {
        base.system = d6poolWith({
            combat: {
                actionUses: D6POOL_EXTENDED.combat.actionUses,
                actionRules: {
                    ...D6POOL_EXTENDED.combat.actionRules!,
                    moveRest: 'keep',
                },
            },
        });

        try {
            const p = spendOwnAction(walked(), ATTACK, rules);

            expect(remainingMovement(p, rules)).toBe(3);
            expect(p.battleData).not.toHaveProperty('closedMoves');
        } finally {
            base.system = undefined;
        }
    });
});
