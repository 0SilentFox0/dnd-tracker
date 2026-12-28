// One accepted act takes exactly the price of what it did, moves included
import { spellsOf } from '../magic-layers-parity/world';

import { actionsOf } from '@/lib/utils/battle/actions/access';
import { budgetsLeft } from '@/lib/utils/battle/economy/access';
import {
    ATTACK_COST,
    costOfAbility,
    costOfControl,
    costOfSpell,
    GEAR_COST,
    secondAttackCost,
} from '@/lib/utils/battle/economy/costs';
import { priceOf } from '@/lib/utils/battle/economy/price';
import {
    type ActionRules,
    actionRulesOf,
} from '@/lib/utils/battle/economy/rules';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    baseMovement,
    movePriced,
} from '@/lib/utils/battle/grid/movement/movement-budget';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { MINOR_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import type { BattleParticipant } from '@/types/battle';

const spells = new Map(
    [...spellsOf('srd-5.2'), ...spellsOf('heroes-homm')].map((s) => [s.id, s])
);

/** The act itself gives back, takes away or closes actions, so its price is not the whole change */
const MOVES_BUDGETS = /"refresh(Action|BonusAction)":true|skip_action|action_or_bonus|no_bonus_action/;

type Spent = Record<string, number>;

const delta = (before: Spent = {}, after: Spent = {}): Spent =>
    Object.fromEntries(
        [...new Set([...Object.keys(before), ...Object.keys(after)])]
            .map((k) => [k, (after[k] ?? 0) - (before[k] ?? 0)])
            .filter(([, n]) => n !== 0)
    );

function costOfLabel(
    label: string,
    actor: BattleParticipant,
    ctx: BattleMutationContext
): ActionCost | null {
    const [verb, , what] = label.split(' ');

    const { rules, map } = ctx.meta;

    switch (verb) {
        case 'attack':
            return ATTACK_COST;
        case 'offhand':
            return secondAttackCost(rules);
        case 'cast':
        case 'longcast': {
            const spell = spells.get(what);

            return spell ? costOfSpell(spell) : null;
        }
        case 'action':
        case 'bonusAction': {
            const ability = actor.battleData.resolvedAbilities.find(
                (a) => a.key === what
            );

            return ability && !MOVES_BUDGETS.test(JSON.stringify(ability))
                ? costOfAbility(ability)
                : null;
        }
        case 'core':
            return what === 'readiedAttack'
                ? null
                : actionsOf(rules).price(what, actor, ctx.participants);
        case 'zone':
        case 'sensor': {
            const by = (
                verb === 'zone'
                    ? map?.spellZones?.[`zone-${actor.basicInfo.id}`]
                    : map?.sensors?.[`eye-${actor.basicInfo.id}`]
            )?.move?.by;

            return by === 'action' || by === 'bonusAction'
                ? costOfControl(by)
                : null;
        }
        case 'gear':
            return GEAR_COST;
        default:
            return null;
    }
}

function moveProblem(
    before: BattleParticipant,
    after: BattleParticipant,
    ctx: BattleMutationContext,
    section: ActionRules
): string | null {
    const { rules } = ctx.meta;

    const speed = baseMovement(before, rules);

    const was = before.battleData.actionBudget;

    const used = after.battleData.movementUsed ?? 0;

    const priced =
        movePriced(rules) && !before.battleData.forcedAction && speed > 0;

    const bought = was?.uses?.move ?? 0;

    const short =
        used - speed * bought - (before.battleData.extraMovement ?? 0);

    const expected =
        priced && used > (before.battleData.movementUsed ?? 0)
            ? Math.max(0, Math.ceil((short - MOVE_EPS) / speed))
            : 0;

    const got = (after.battleData.actionBudget?.uses?.move ?? 0) - bought;

    if (got !== expected)
        return `walked to ${used} at speed ${speed} with ${bought} bought: ${got} moves, not ${expected}`;

    if (!got) return null;

    const { budget, amount } = priceOf({ kind: 'main', use: 'move' }, section);

    const taken = delta(was?.spent, after.battleData.actionBudget?.spent);

    return (taken[budget] ?? 0) === amount * got
        ? null
        : `${got} moves took ${JSON.stringify(taken)}`;
}

export interface PriceTally {
    paid: number;
    moves: number;
}

/** `before` and `after` of one accepted request; `events` tell a pull, which ends movement unpaid */
export function priceProblem(
    label: string,
    before: BattleMutationContext,
    after: BattleMutationContext,
    tally: PriceTally
): string | null {
    const [verb, id] = label.split(' ');

    const section = actionRulesOf(before.meta.rules);

    const actor = before.participants.find((p) => p.basicInfo.id === id);

    const then = after.participants.find((p) => p.basicInfo.id === id);

    if (!section || !actor || !then) return null;

    if (verb === 'move') {
        if (before.meta.map?.spellZones) {
            const pulled = after.scene.status !== before.scene.status;

            if (pulled) return null;
        }

        const problem = moveProblem(actor, then, before, section);

        if (then.battleData.actionBudget?.uses?.move) tally.moves++;

        return problem;
    }

    const cost = costOfLabel(label, actor, before);

    // a reaction has no price, a marker of Slow closes the other budgets
    if (!cost || cost.kind === 'reaction' || closesBudgets(then)) return null;

    // a kill may give the action back within the same request
    if (restoresOnKill(actor) && kills(before, after)) return null;

    const was = actor.battleData.actionBudget;

    const now = then.battleData.actionBudget;

    const taken = delta(was?.spent, now?.spent);

    const uses = delta(was?.uses, now?.uses);

    delete uses.move;

    const movePrice = priceOf({ kind: 'main', use: 'move' }, section);

    const bought =
        (now?.uses?.move ?? 0) - (was?.uses?.move ?? 0);

    // a move bought on the way, as by a spell that takes movement, is paid on top
    if (bought)
        taken[movePrice.budget] =
            (taken[movePrice.budget] ?? 0) - movePrice.amount * bought;

    if (!taken[movePrice.budget]) delete taken[movePrice.budget];

    // a critical of an attack may take the whole bonus budget: a loss, not a price
    if (
        (verb === 'attack' || verb === 'offhand') &&
        budgetsLeft(then, before.meta.rules).some(
            (b) => b.id === MINOR_BUDGET && b.left === 0
        ) &&
        priceOf(cost, section).budget !== MINOR_BUDGET
    )
        delete taken[MINOR_BUDGET];

    const counted = Object.values(uses).reduce((sum, n) => sum + n, 0);

    const { budget, amount } = priceOf(cost, section);

    const wanted = counted && amount ? { [budget]: amount } : {};

    if (counted > 1 || JSON.stringify(taken) !== JSON.stringify(wanted))
        return `took ${JSON.stringify(taken)} and counted ${JSON.stringify(uses)}, the price is ${amount} of ${budget}`;

    if (counted) tally.paid++;

    return null;
}

/** Slow and its likes empty budgets, whoever put them on, maybe by striking back */
const closesBudgets = (p: BattleParticipant) =>
    MOVES_BUDGETS.test(JSON.stringify(p.battleData.activeEffects));

const restoresOnKill = (p: BattleParticipant) =>
    p.battleData.resolvedAbilities.some(
        (a) =>
            a.trigger.event === 'kill' &&
            JSON.stringify(a.effects).includes('grantAction')
    );

const standing = (ctx: BattleMutationContext) =>
    ctx.participants.filter((p) => p.combatStats.status === 'active').length;

const kills = (before: BattleMutationContext, after: BattleMutationContext) =>
    standing(after) < standing(before);
