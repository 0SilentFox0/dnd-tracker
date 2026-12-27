import { MIN_PACE } from '@/lib/constants/battle/balance';
import { perTurnOf, priceOf } from '@/lib/utils/battle/economy/price';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import {
    type CustomMechanic,
    ownMechanics,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { previewOdds } from '@/lib/utils/rules/mechanics/mechanic-preview';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { PartyPace } from '@/types/battle/setup';

/** The campaign's own action budgets; null when the turn is the system's */
function ownActions(rules: Ruleset) {
    const actions = actionRulesOf(rules);

    return actions && actions === rules.actionBudgets ? actions : null;
}

/** How many attacks a turn can buy; 0 when none, 1 for a system turn */
export function attacksPerTurn(rules: Ruleset): number {
    const actions = ownActions(rules);

    if (!actions) return 1;

    const price = priceOf({ kind: 'main', use: 'attack' }, actions);

    const perTurn = perTurnOf(actions, price.budget);

    const limit = actions.limits.find((l) => l.use === 'attack')?.perTurn;

    return Math.min(limit ?? Infinity, Math.floor(perTurn / price.amount));
}

interface Chances {
    extraTurn: number;
    skipsTurn: number;
    strikesBack: number;
}

const has = (m: CustomMechanic, ...kinds: string[]) => {
    const text = JSON.stringify(m.ability.effects);

    return kinds.some((kind) => text.includes(`"kind":"${kind}"`));
};

function chancesOf(m: CustomMechanic, rules: Ruleset): Chances | null {
    const extra = has(m, 'extraTurn');

    const back = has(m, 'strikeBack');

    // on other triggers the preview may take the turn from the other side, not from the owner
    const skips =
        m.ability.trigger.event === 'turnStart' &&
        has(m, 'applyCondition', 'forcedAction');

    if (!extra && !back && !skips) return null;

    const odds = previewOdds(m, rules);

    return {
        extraTurn: extra ? odds.extraTurn : 0,
        skipsTurn: skips ? odds.skipsTurn : 0,
        strikesBack: back ? odds.strikesBack : 0,
    };
}

function sidePace(
    who: 'heroes' | 'units',
    attacks: number,
    mechanics: Array<{ appliesTo: string; chances: Chances }>
): number {
    const own = mechanics.filter(
        (m) => m.appliesTo === 'all' || m.appliesTo === who
    );

    const share = (key: keyof Chances) =>
        Math.min(
            1,
            own.reduce((sum, m) => sum + m.chances[key], 0)
        );

    const turns = 1 + share('extraTurn') - share('skipsTurn');

    return Math.max(MIN_PACE, attacks * turns + share('strikesBack'));
}

function countPace(rules: Ruleset): PartyPace {
    // no attack to buy still counts as one, so nothing divides by zero
    const attacks = Math.max(1, attacksPerTurn(rules));

    const mechanics = ownMechanics(rules.customMechanics.list)
        .filter((m) => m.enabled)
        .flatMap((m) => {
            const chances = chancesOf(m, rules);

            return chances ? [{ appliesTo: m.appliesTo, chances }] : [];
        });

    const once = ownActions(rules)?.extraAttacks === 'once' && attacks > 1;

    return {
        heroes: sidePace('heroes', attacks, mechanics),
        units: sidePace('units', attacks, mechanics),
        ...(once && { once: attacks }),
    };
}

const counted = new WeakMap<Ruleset, PartyPace>();

/** Attacks a turn brings on each side, against 1 in a system turn. Takes the full rules, mechanics included */
export function paceOf(rules: Ruleset): PartyPace {
    let pace = counted.get(rules);

    if (!pace) {
        pace = countPace(rules);
        counted.set(rules, pace);
    }

    return pace;
}
