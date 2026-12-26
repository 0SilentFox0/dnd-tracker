import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type { Condition } from '@/lib/utils/abilities/schema';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const isSelfHp = (c: Condition): boolean =>
    (c.type === 'hpAbove' || c.type === 'hpBelow' || c.type === 'hpAtMost') &&
    c.who === 'self';

function matches(c: Condition, leaf: (c: Condition) => boolean): boolean {
    if (leaf(c)) return true;

    if (c.type === 'not') return matches(c.condition, leaf);

    return (
        (c.type === 'all' || c.type === 'any') &&
        c.conditions.every((x) => matches(x, leaf))
    );
}

const isStateLeaf = (c: Condition): boolean =>
    c.type === 'notMoved' || c.type === 'inLight' || isSelfHp(c);

function known(
    c: Condition | undefined,
    leaf: (c: Condition) => boolean
): Condition | undefined {
    if (!c) return undefined;

    if (matches(c, leaf)) return c;

    if (c.type !== 'all') return undefined;

    const parts = c.conditions.flatMap((x) => {
        const p = known(x, leaf);

        return p ? [p] : [];
    });

    return parts.length ? { ...c, conditions: parts } : undefined;
}

/** The part of a condition decidable at use time without an event: a wholly state-based condition, or the state-based members of an `all`. */
export const conditionKnownAtUse = (c?: Condition): Condition | undefined =>
    known(c, isStateLeaf);

/** False when a use-time self-HP condition (an HP-gated ability) fails, so the action must not be offered or spent. */
export function selfHpConditionMet(
    ability: { condition?: Condition },
    owner: BattleParticipant
): boolean {
    const hp = known(ability.condition, isSelfHp);

    return (
        !hp ||
        evaluateCondition(hp, { owner, event: null, participants: [owner] })
    );
}

const isTypeLeaf = (c: Condition): boolean =>
    c.type === 'targetCreatureType' &&
    (c.who ?? 'eventTarget') === 'eventTarget';

/** False when the chosen target fails the creature-type part of a button ability's condition (e.g. no blood: undead, constructs). */
export function targetConditionMet(
    ability: {
        key: string;
        condition?: Condition;
        trigger: { event: string };
    },
    owner: BattleParticipant,
    target: BattleParticipant
): boolean {
    const typed = known(ability.condition, isTypeLeaf);

    if (!typed) return true;

    const event: AbilityEvent = {
        type: ability.trigger.event === 'action' ? 'action' : 'bonusAction',
        actorId: owner.basicInfo.id,
        abilityKey: ability.key,
        targetIds: [target.basicInfo.id],
    };

    return evaluateCondition(typed, {
        owner,
        event,
        participants: [owner, target],
    });
}
