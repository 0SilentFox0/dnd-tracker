import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    RESTRICTED_ACTION_KINDS,
    type RestrictedActionKind,
} from '@/lib/utils/abilities/schema/kinds';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { priceOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { MAIN_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

/**
 * Whether the act takes the main budget, the only one a restricted unit can be in.
 * The system's own turn has no prices: `systemTurn` is its answer.
 */
export function fallsInMain(
    cost: ActionCost,
    rules: Ruleset,
    systemTurn: boolean
): boolean {
    const section = actionRulesOf(rules);

    if (!section) return systemTurn;

    return (
        cost.kind !== 'reaction' &&
        priceOf(cost, section).budget === MAIN_BUDGET
    );
}

export const availableActions = (
    p: BattleParticipant,
    rules: Ruleset
): number =>
    economyOf(rules)
        .left(p, rules)
        .find((l) => l.kind === 'main')?.left ?? 0;

/** Whether paying this cost would take a unit that only the restricted kinds may use */
export function restrictedOnly(
    p: BattleParticipant,
    rules: Ruleset,
    cost: ActionCost = { kind: 'main' }
): boolean {
    const r = p.battleData.restrictedActions;

    const available = availableActions(p, rules);

    return (
        !!r &&
        r.left > 0 &&
        available > 0 &&
        r.left > available - economyOf(rules).mainPrice(cost)
    );
}

const costOf = (use: string): ActionCost => ({
    kind: 'main',
    use:
        use === 'attack1'
            ? 'attack'
            : use === 'ability'
              ? 'ability'
              : use === 'spell'
                ? 'spell'
                : `action:${use}`,
});

export function banishedActionBlock(
    p: BattleParticipant,
    use: string
): LogLine | null {
    const off = offMapOf(p);

    return off?.mode === 'banish' && off.escape && use !== 'escape'
        ? textRef(REJECT.banishedOnlyEscape)
        : null;
}

export function restrictedActionBlock(
    p: BattleParticipant,
    use: string,
    rules: Ruleset,
    cost: ActionCost = costOf(use)
): LogLine | null {
    const banished = banishedActionBlock(p, use);

    if (banished) return banished;

    const r = p.battleData.restrictedActions;

    if (
        !r ||
        !restrictedOnly(p, rules, cost) ||
        (r.only as string[]).includes(use)
    )
        return null;

    return textRef('battleActions.restricted.only', {
        ...Object.fromEntries(
            RESTRICTED_ACTION_KINDS.map((k) => [
                k,
                r.only.includes(k) ? 'yes' : 'no',
            ])
        ),
    });
}

export function grantRestricted(
    p: BattleParticipant,
    n: number,
    only: RestrictedActionKind[]
): BattleParticipant {
    if (n <= 0 || !only.length) return p;

    const r = p.battleData.restrictedActions;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            restrictedActions: {
                only: [...new Set([...(r?.only ?? []), ...only])],
                left: (r?.left ?? 0) + n,
            },
        },
    };
}
