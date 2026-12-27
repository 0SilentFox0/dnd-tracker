import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import {
    movementOver,
    movePriceOf,
    movesFor,
    payMove,
    reachableMovement,
} from '@/lib/utils/battle/economy/move';
import {
    grantMoveBlock,
    spendGrantMove,
} from '@/lib/utils/battle/spell/source/grant-move';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { runCoreAction } from '@/systems/d20/rules/actions/run';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 30,
    rows: 5,
    background: null,
    opacity: 0.3,
};

const budget = (id: string, perTurn: number) => ({
    ...ACTION_BUDGETS_DEFAULTS.budgets[0],
    id,
    perTurn,
});

const three: ActionBudgetsRules = {
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budget('main', 3), budget('minor', 1)],
    costs: { move: { budget: 'main', amount: 1 } },
};

const rules = {
    ...DEFAULT_RULES,
    actions: { ...DEFAULT_RULES.actions, enabled: true },
    actionBudgets: three,
};

const at = (
    p: BattleParticipant,
    position: GridPoint,
    data: Partial<BattleParticipant['battleData']> = {}
): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, speed: 30 },
    battleData: { ...p.battleData, position, ...data },
});

const far = at(goblin, { x: 29, y: 4 });

const ctx = (
    participants: BattleParticipant[],
    isDM = false,
    rng?: () => number
) => {
    const base = context({ participants, isDM, rng });

    return { ...base, meta: { ...base.meta, rules, map } };
};

const walk = (
    mover: BattleParticipant,
    x: number,
    others: BattleParticipant[] = [far],
    rng?: () => number
) =>
    moveMutation(ctx([mover, ...others], false, rng), {
        participantId: 'hero',
        to: { x, y: mover.battleData.position?.y ?? 0 },
    }).participants[0];

const uses = (p: BattleParticipant) =>
    p.battleData.actionBudget?.uses?.move ?? 0;

const start = at(hero, { x: 0, y: 0 });

describe('moving for actions', () => {
    it('buys one move for a speed and two beyond it', () => {
        expect(uses(walk(start, 6))).toBe(1);

        const two = walk(start, 7);

        expect(uses(two)).toBe(2);
        expect(two.battleData.actionBudget?.spent).toEqual({ main: 2 });
        expect(two.battleData.movementUsed).toBe(7);
    });

    it('keeps the unspent cells of a bought move', () => {
        const next = walk(walk(start, 2), 6);

        expect(uses(next)).toBe(1);
    });

    it('does not reach farther than the actions left can buy', () => {
        const spent = at(hero, { x: 0, y: 0 }, {
            actionBudget: { spent: { main: 2 } },
        });

        expect(reachableMovement(spent, rules)).toBe(6);
        expect(() => walk(spent, 7)).toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
        expect(walk(spent, 6).actionFlags.hasUsedAction).toBe(true);
    });

    it('offers nothing and never loops at speed 0', () => {
        const stuck = {
            ...start,
            combatStats: { ...start.combatStats, speed: 0 },
        };

        expect(reachableMovement(stuck, rules)).toBe(0);
        expect(movesFor(stuck, 3, rules)).toBe(0);
        expect(payMove(stuck, rules)).toBe(stuck);
    });

    it('tells how many moves a way would buy', () => {
        expect(movesFor(start, 6, rules)).toBe(1);
        expect(movesFor(start, 7, rules)).toBe(2);
        expect(movesFor(walk(start, 2), 4, rules)).toBe(0);
        expect(movePriceOf(rules)).toBe(1);
    });

    it('lets a dash walk with no move bought', () => {
        const dashed = at(hero, { x: 0, y: 0 }, { extraMovement: 6 });

        expect(uses(walk(dashed, 6))).toBe(0);
        expect(uses(walk(dashed, 7))).toBe(1);
    });

    it('costs a forced walk and a DM placement nothing', () => {
        const fleeing = at(hero, { x: 0, y: 0 }, {
            forcedAction: { action: 'flee' },
        });

        expect(uses(payMove({ ...fleeing }, rules))).toBe(0);
        expect(reachableMovement(fleeing, rules)).toBe(6);

        const placed = moveMutation(ctx([start, far], true), {
            participantId: 'hero',
            to: { x: 12, y: 0 },
            free: true,
        }).participants[0];

        expect(uses(placed)).toBe(0);
        expect(placed.actionFlags.hasUsedAction).toBe(false);
    });

    it('changes nothing without a move price', () => {
        expect(payMove(start, DEFAULT_RULES)).toBe(start);
        expect(reachableMovement(start, DEFAULT_RULES)).toBe(6);
    });

    it('pays only for the cells walked before an opportunity strike stops it', () => {
        const strikes = mechanicAbilities(
            {
                customMechanics: {
                    list: [READY_MECHANICS.opportunity.build(DEFAULT_RULES)],
                },
            },
            'units'
        );

        const brute = at(goblin, { x: 1, y: 1 }, {
            resolvedAbilities: strikes,
            attacks: [
                {
                    id: 'sw',
                    name: 'Sword',
                    type: 'melee',
                    attackBonus: 100,
                    damageDice: '100d6',
                    damageType: 'slashing',
                } as never,
            ],
        });

        const frail = {
            ...start,
            combatStats: { ...start.combatStats, currentHp: 1 },
        };

        // a natural 1 would miss and let the walker pass
        const moved = walk(frail, 12, [brute], () => 0.5);

        expect(moved.battleData.position?.x).toBeLessThan(6);
        expect(uses(moved)).toBe(1);
    });

    const struckAt = (effect: unknown) => {
        const strikes = mechanicAbilities(
            {
                customMechanics: {
                    list: [READY_MECHANICS.opportunity.build(DEFAULT_RULES)],
                },
            },
            'units'
        );

        const brute = at(goblin, { x: 7, y: 1 }, {
            resolvedAbilities: [
                ...strikes,
                {
                    key: 'pin',
                    name: 'Pin',
                    source: 'feature',
                    trigger: { event: 'hit', role: 'attacker' },
                    effects: [effect],
                } as never,
            ],
            attacks: [
                {
                    id: 'sw',
                    name: 'Sword',
                    type: 'melee',
                    attackBonus: 100,
                    damageDice: '1d4',
                    damageType: 'slashing',
                } as never,
            ],
        });

        return walk(
            { ...start, combatStats: { ...start.combatStats, currentHp: 200 } },
            12,
            [brute],
            () => 0.5
        );
    };

    it('pays for the walked cells when a strike immobilizes', () => {
        const moved = struckAt({
            kind: 'applyCondition',
            condition: 'immobilized',
            duration: { rounds: 2 },
            target: 'eventTarget',
        });

        expect(moved.battleData.movementUsed).toBe(8);
        expect(uses(moved)).toBe(2);
    });

    it('does not overcharge when a strike cuts the speed', () => {
        const moved = struckAt({
            kind: 'modifyStat',
            stat: 'speed',
            flat: -20,
            duration: { rounds: 2 },
            target: 'eventTarget',
        });

        expect(moved.battleData.movementUsed).toBeGreaterThan(6);
        expect(uses(moved)).toBe(2);
    });

    it('does not buy a move with the attack-only extra action', () => {
        const hasted = at(hero, { x: 0, y: 0 }, {
            actionBudget: { spent: { main: 3 }, extra: { main: 1 } },
            restrictedActions: { only: ['attack1', 'dash'], left: 1 },
        });

        expect(reachableMovement(hasted, rules)).toBe(0);
        expect(() => walk(hasted, 1)).toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });

    it('buys the double cells of a dragged creature', () => {
        const held = at(goblin, { x: 1, y: 1 }, {
            activeEffects: [
                {
                    id: 'g',
                    name: 'Grappled',
                    abilityKey: 'core:grapple:hero',
                    source: { participantId: 'hero' },
                    effects: [{ type: 'grappled' }],
                } as never,
            ],
        });

        const moved = walk(at(hero, { x: 1, y: 0 }), 5, [held]);

        expect(moved.battleData.movementUsed).toBe(8);
        expect(uses(moved)).toBe(2);
    });

    it('buys a move to stand up', () => {
        const prone = at(hero, { x: 0, y: 0 }, {
            activeEffects: [
                { id: 'p', name: 'Prone', effects: [{ type: 'prone' }] } as never,
            ],
        });

        const [stood] = runCoreAction({
            body: { participantId: 'hero', action: 'standUp' },
            participants: [prone, far],
            map,
            round: 1,
            rules,
            rng: () => 0.5,
        } as never).participants;

        expect(stood.battleData.movementUsed).toBe(3);
        expect(uses(stood)).toBe(1);
    });

    it('buys a move for a spell that takes movement', () => {
        const grant = { key: 'g', noAction: true, moveFeet: 10 } as never;

        expect(grantMoveBlock(start, grant, 1, rules)).toBeNull();

        const cast = spendGrantMove(start, grant, 1, rules);

        expect(cast.battleData.movementUsed).toBe(2);
        expect(uses(cast)).toBe(1);
    });

    it('ends the movement with nothing left to buy', () => {
        const pulled = walk(start, 2);

        const over = {
            ...pulled,
            battleData: {
                ...pulled.battleData,
                movementUsed: movementOver(pulled, rules),
            },
        };

        expect(reachableMovement(over, rules)).toBe(0);
        expect(movementOver(start, DEFAULT_RULES)).toBe(6);
    });
});
