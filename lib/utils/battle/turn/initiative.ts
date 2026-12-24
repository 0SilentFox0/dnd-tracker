import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { BattleParticipant } from '@/types/battle';

/** `edition` is optional: a module section some rule systems read for their initiative */
export type InitiativeRules = Pick<Ruleset, 'initiative' | 'system'> &
    Partial<Pick<Ruleset, 'edition'>>;

export interface InitiativeRoll {
    rules: InitiativeRules;
    rng?: () => number;
    /** Overrides the static/roll mode of the initiative section: true always rolls, false never */
    roll?: boolean;
}

export interface InitiativeResult {
    total: number;
    roll: number | null;
    die: number | null;
}

/** Roll mode: the system's roll (d20 + DEX for d20 systems); pinned (always-first) bases stay static. */
export function scoreInitiative(
    participant: BattleParticipant,
    participants: BattleParticipant[] = [participant],
    roll: InitiativeRoll
): InitiativeResult {
    const bonus = collectModifiers(
        withSelf(participants, participant),
        participant.basicInfo.id,
        { stat: 'initiative' }
    ).flat;

    const { rules } = roll;

    const score = ruleSystemOf(rules).combat.initiative(participant, {
        rules,
        rng: roll.rng ?? Math.random,
        roll: roll.roll,
    });

    return { ...score, total: score.total + bonus };
}

export const calculateInitiative = (
    participant: BattleParticipant,
    participants: BattleParticipant[] = [participant],
    roll: InitiativeRoll
): number => scoreInitiative(participant, participants, roll).total;

/** Stored base plus bonuses, never rolled, whatever the rules mode (character sheet, summons). */
export const staticInitiative = (
    participant: BattleParticipant,
    participants: BattleParticipant[],
    rules: InitiativeRules
): number =>
    calculateInitiative(participant, participants, { rules, roll: false });

/** Roll mode: the modifier the roll adds to its die, the stored base takes no part in it */
export function sheetInitiative(
    participant: BattleParticipant,
    rules: InitiativeRules
): { initiative: number; initiativeRolled?: true } {
    const modifier = ruleSystemOf(rules).progression.initiativeModifier?.(
        rules,
        participant.abilities
    );

    if (typeof modifier === 'number') {
        const { total, roll } = scoreInitiative(participant, [participant], {
            rules,
            rng: () => 0,
        });

        if (roll !== null)
            return { initiative: total - roll, initiativeRolled: true };
    }

    return { initiative: staticInitiative(participant, [participant], rules) };
}

export function compareInitiative(
    a: BattleParticipant,
    b: BattleParticipant,
    rules: InitiativeRules
): number {
    if (b.abilities.initiative !== a.abilities.initiative)
        return b.abilities.initiative - a.abilities.initiative;

    if (b.abilities.baseInitiative !== a.abilities.baseInitiative)
        return b.abilities.baseInitiative - a.abilities.baseInitiative;

    const { tieBreak } = ruleSystemOf(rules).combat;

    return tieBreak(b) - tieBreak(a);
}

/** Index at which `p` fits into `order` (first slot it outranks at or after `from`), or `order.length`. */
export function initiativeSlot(
    order: BattleParticipant[],
    p: BattleParticipant,
    rules: InitiativeRules,
    from = 0
): number {
    const at = order.findIndex(
        (other, i) => i >= from && compareInitiative(p, other, rules) < 0
    );

    return at === -1 ? order.length : at;
}

export function sortByInitiative(
    participants: BattleParticipant[],
    rules: InitiativeRules
): BattleParticipant[] {
    return [...participants].sort((a, b) => compareInitiative(a, b, rules));
}
