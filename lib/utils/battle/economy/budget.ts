import { EffectMarker } from '@/lib/constants/battle';
import {
    perTurnOf,
    priceOf,
} from '@/lib/utils/battle/economy/price';
import type { ActionRules } from '@/lib/utils/battle/economy/rules';
import {
    bump,
    leftOf,
    totalOf,
    withBudget,
} from '@/lib/utils/battle/economy/state';
import type {
    ActionCost,
    ActionUse,
    EconomyBlock,
    EconomyLose,
    EconomyReset,
    RuleSystemEconomy,
    SpendKind,
} from '@/lib/utils/battle/economy/types';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import {
    MAIN_BUDGET,
    MINOR_BUDGET,
} from '@/lib/utils/rules/action-budgets/ids';
import type { BattleParticipant } from '@/types/battle';
import type { ActionBudgetState } from '@/types/battle/participant-state';

const withReaction = (
    p: BattleParticipant,
    used: boolean
): BattleParticipant => ({
    ...p,
    actionFlags: { ...p.actionFlags, hasUsedReaction: used },
});

const idOfKind = (kind: SpendKind): string =>
    kind === 'minor' ? MINOR_BUDGET : MAIN_BUDGET;

const ids = (rules: ActionRules): string[] => rules.budgets.map((b) => b.id);

/** Everything the turn gave and was given in these budgets counts as spent */
function emptied(
    state: ActionBudgetState | undefined,
    lost: readonly string[],
    rules: ActionRules
): ActionBudgetState {
    return {
        ...state,
        spent: {
            ...state?.spent,
            ...Object.fromEntries(
                lost.map((id) => [id, totalOf(state, id, rules)])
            ),
        },
    };
}

/** Units above the turn's own stock are gone; the same state when there are none */
function capped(
    state: ActionBudgetState | undefined,
    id: string,
    rules: ActionRules
): ActionBudgetState | undefined {
    const over = leftOf(state, id, rules) - perTurnOf(rules, id);

    return over > 0
        ? { ...state, extra: bump(state?.extra, id, -over) }
        : state;
}

/** "An action or a bonus action": spending from one budget closes the others */
function slowed(
    state: ActionBudgetState,
    paid: string,
    rules: ActionRules
): ActionBudgetState | undefined {
    const others = ids(rules).filter((id) => id !== paid);

    return capped(emptied(state, others, rules), paid, rules);
}

function clampRestricted(p: BattleParticipant, rules: ActionRules) {
    const r = p.battleData.restrictedActions;

    const left = leftOf(p.battleData.actionBudget, MAIN_BUDGET, rules);

    return !r || r.left <= left
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  restrictedActions: { ...r, left },
              },
          };
}

/** An item with no limit of its own counts as an ability, as it is priced */
const counted = (use: ActionUse, rules: ActionRules): ActionUse =>
    use === 'item' && !rules.limits.some((l) => l.use === use)
        ? 'ability'
        : use;

function blockerOf(
    p: BattleParticipant,
    cost: ActionCost,
    rules: ActionRules
): EconomyBlock | null {
    if (cost.kind === 'reaction')
        return p.actionFlags.hasUsedReaction ? { code: 'spent' } : null;

    const state = p.battleData.actionBudget;

    const use = cost.use && counted(cost.use, rules);

    const limit = rules.limits.find((l) => l.use === use);

    if (limit && (state?.uses?.[limit.use] ?? 0) >= limit.perTurn)
        return { code: 'limit' };

    const { budget, amount } = priceOf(cost, rules);

    const left = leftOf(state, budget, rules);

    if (left >= amount) return null;

    return left === 0
        ? { code: 'spent' }
        : { code: 'short', need: amount, left };
}

function spend(
    p: BattleParticipant,
    cost: ActionCost,
    rules: ActionRules
): BattleParticipant {
    if (cost.kind === 'reaction') return withReaction(p, true);

    const state = p.battleData.actionBudget;

    const { budget, amount } = priceOf(cost, rules);

    const paid = Math.min(amount, leftOf(state, budget, rules));

    const next: ActionBudgetState = {
        ...state,
        spent: bump(state?.spent, budget, paid),
        ...(cost.use && {
            uses: bump(state?.uses, counted(cost.use, rules), 1),
        }),
    };

    const spent = withBudget(p, next, rules);

    const clamped =
        budget === MAIN_BUDGET ? clampRestricted(spent, rules) : spent;

    return amount > 0 && hasEffectMarker(p, EffectMarker.ACTION_OR_BONUS)
        ? withBudget(clamped, slowed(next, budget, rules), rules)
        : clamped;
}

function lose(
    p: BattleParticipant,
    kinds: readonly SpendKind[],
    { all, price }: EconomyLose,
    rules: ActionRules
): BattleParticipant {
    const flagged = kinds.includes('reaction') ? withReaction(p, true) : p;

    const lost = kinds.filter((k) => k !== 'reaction');

    // 'paid': what was spent on the act is all it costs
    if (!lost.length || price === 'paid') return flagged;

    let state = flagged.battleData.actionBudget;

    if (price) {
        for (const kind of lost) {
            const { budget, amount } = priceOf({ kind, use: price }, rules);

            const paid = Math.min(amount, leftOf(state, budget, rules));

            state = { ...state, spent: bump(state?.spent, budget, paid) };
        }
    } else {
        const others =
            all && lost.includes('main')
                ? ids(rules).filter(
                      (id) => id !== MAIN_BUDGET && id !== MINOR_BUDGET
                  )
                : [];

        state = emptied(state, [...lost.map(idOfKind), ...others], rules);
    }

    return withBudget(flagged, state, rules);
}

function reset(
    p: BattleParticipant,
    { lost, extra, take = 0 }: EconomyReset,
    rules: ActionRules
): BattleParticipant {
    const granted = extra > 0 ? { extra: { [MAIN_BUDGET]: extra } } : {};

    let state = emptied(
        granted,
        lost.filter((k) => k !== 'reaction').map(idOfKind),
        rules
    );

    if (take > 0) {
        const taken = Math.min(take, leftOf(state, MAIN_BUDGET, rules));

        state = { ...state, spent: bump(state.spent, MAIN_BUDGET, taken) };
    }

    return withReaction(
        withBudget(p, state, rules),
        lost.includes('reaction')
    );
}

function restore(
    p: BattleParticipant,
    kinds: readonly SpendKind[],
    rules: ActionRules
): BattleParticipant {
    let next = kinds.includes('reaction') ? withReaction(p, false) : p;

    for (const kind of kinds) {
        if (kind === 'reaction') continue;

        const id = idOfKind(kind);

        const state = next.battleData.actionBudget;

        if (leftOf(state, id, rules) < perTurnOf(rules, id))
            next = withBudget(
                next,
                { ...state, spent: bump(state?.spent, id, -1) },
                rules
            );
    }

    return next;
}

function expire(
    p: BattleParticipant,
    rules: ActionRules
): BattleParticipant {
    const before = p.battleData.actionBudget;

    const after = ids(rules).reduce(
        (state, id) => capped(state, id, rules),
        before
    );

    return after === before ? p : withBudget(p, after, rules);
}

function grant(
    p: BattleParticipant,
    n: number,
    rules: ActionRules
): BattleParticipant {
    if (n <= 0) return p;

    const state = p.battleData.actionBudget;

    return withBudget(
        p,
        { ...state, extra: bump(state?.extra, MAIN_BUDGET, n) },
        rules
    );
}

/** Buying moves alone is not yet acting */
function acted(p: BattleParticipant, rules: ActionRules): boolean {
    const state = p.battleData.actionBudget;

    const move = priceOf({ kind: 'main', use: 'move' }, rules);

    const onMoves = (state?.uses?.move ?? 0) * move.amount;

    return Object.entries(state?.spent ?? {}).some(
        ([id, n]) => n > (id === move.budget ? onMoves : 0)
    );
}

export function budgetEconomyOf(rules: ActionRules): RuleSystemEconomy {
    const unit = (p: BattleParticipant, id: string) => {
        const left = leftOf(p.battleData.actionBudget, id, rules);

        return { left, max: Math.max(perTurnOf(rules, id), left) };
    };

    return {
        blocker: (p, cost) => blockerOf(p, cost, rules),
        canBegin: (p, cost) => blockerOf(p, cost, rules) === null,
        spend: (p, cost) => spend(p, cost, rules),
        lose: (p, kinds, opts = {}) => lose(p, kinds, opts, rules),
        expire: (p) => expire(p, rules),
        restore: (p, kinds) => restore(p, kinds, rules),
        grant: (p, n) => grant(p, n, rules),
        reset: (p, ctx) => reset(p, ctx, rules),
        left: (p) => [
            { kind: 'main', ...unit(p, MAIN_BUDGET) },
            { kind: 'minor', ...unit(p, MINOR_BUDGET) },
            {
                kind: 'reaction',
                left: p.actionFlags.hasUsedReaction ? 0 : 1,
                max: 1,
            },
        ],
        budgets: (p) =>
            rules.budgets.map((b) => ({ id: b.id, ...unit(p, b.id) })),
        untouched: (p) =>
            !Object.values(p.battleData.actionBudget?.spent ?? {}).some(
                (n) => n > 0
            ),
        acted: (p) => acted(p, rules),
        mainPrice(cost) {
            const { budget, amount } = priceOf(cost, rules);

            return budget === MAIN_BUDGET ? amount : 0;
        },
        extraStrikes: (p, n) =>
            rules.extraAttacks === 'once' &&
            (p.battleData.actionBudget?.uses?.attack ?? 0) > 0
                ? 0
                : n,
    };
}
