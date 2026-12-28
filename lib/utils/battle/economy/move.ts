import { economyOf } from '@/lib/utils/battle/economy/access';
import { priceOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    baseMovement,
    movementBudget,
    movePriced,
    remainingMovement,
} from '@/lib/utils/battle/grid/movement/movement-budget';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import { restrictedOnly } from '@/lib/utils/battle/participant/restricted-actions';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export { movePriced };

const MOVE: ActionCost = { kind: 'main', use: 'move' };

/** A forced move goes on the plain speed and is never paid for */
const buys = (p: BattleParticipant, rules: Ruleset): boolean =>
    movePriced(rules) && !p.battleData.forcedAction;

/** An extra action left for attacks and the like never pays for a move */
const mayBuy = (p: BattleParticipant, rules: Ruleset): boolean =>
    !economyOf(rules).blocker(p, MOVE, rules) &&
    !restrictedOnly(p, rules, MOVE);

/** Buys moves one by one while `wants` says so and the turn can pay */
function buyWhile(
    p: BattleParticipant,
    rules: Ruleset,
    wants: (next: BattleParticipant) => boolean
): BattleParticipant {
    if (!buys(p, rules) || baseMovement(p, rules) <= 0) return p;

    const economy = economyOf(rules);

    let next = p;

    while (wants(next) && mayBuy(next, rules))
        next = economy.spend(next, MOVE, rules);

    return next;
}

/** Cells still walkable this turn, counting the moves that can still be bought */
export function reachableMovement(
    p: BattleParticipant,
    rules: Ruleset
): number {
    if (!buys(p, rules)) return remainingMovement(p, rules);

    const all = buyWhile(p, rules, () => true);

    return remainingMovement(all, rules);
}

/** Pays for the cells already in `movementUsed`; never refunds */
export const payMove = (
    p: BattleParticipant,
    rules: Ruleset
): BattleParticipant =>
    buyWhile(
        p,
        rules,
        (next) =>
            (next.battleData.movementUsed ?? 0) >
            movementBudget(next, rules) + MOVE_EPS
    );

/** Pays for a walk at the speed the walker set out with: a strike on the way changes no bill */
export function payWalk(
    before: BattleParticipant,
    after: BattleParticipant,
    rules: Ruleset
): BattleParticipant {
    const walked =
        (after.battleData.movementUsed ?? 0) -
        (before.battleData.movementUsed ?? 0);

    let next = after;

    for (let n = movesFor(before, walked, rules); n > 0; n--) {
        if (!mayBuy(next, rules)) break;

        next = economyOf(rules).spend(next, MOVE, rules);
    }

    return next;
}

/** `movementUsed` of one whose movement is over: nothing left, nothing more to buy */
export function movementOver(p: BattleParticipant, rules: Ruleset): number {
    const used = p.battleData.movementUsed ?? 0;

    return buys(p, rules)
        ? used + reachableMovement(p, rules)
        : Math.max(used, movementBudget(p, rules));
}

/** How many moves walking `cells` more would buy */
export function movesFor(
    p: BattleParticipant,
    cells: number,
    rules: Ruleset
): number {
    const base = baseMovement(p, rules);

    if (!buys(p, rules) || base <= 0) return 0;

    const short =
        (p.battleData.movementUsed ?? 0) + cells - movementBudget(p, rules);

    return Math.max(0, Math.ceil((short - MOVE_EPS) / base));
}

/** Units of its budget the moves take, for the "2 actions" label */
export const movePriceOf = (rules: Ruleset): number => {
    const section = actionRulesOf(rules);

    return section && movePriced(rules) ? priceOf(MOVE, section).amount : 0;
};
