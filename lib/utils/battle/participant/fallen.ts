import { CombatStatus } from '@/lib/constants/battle';
import {
    isEscaped,
    withActiveEffects,
} from '@/lib/utils/abilities/engine/core/participants';
import { restoreCharm } from '@/lib/utils/abilities/engine/effects/charm';
import { dropHelpFrom } from '@/lib/utils/battle/actions/effects';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

type Keeps = (effect: ActiveEffect) => boolean;

const keptEffects = (p: BattleParticipant, keeps?: Keeps): ActiveEffect[] =>
    keeps && p.combatStats.status === CombatStatus.UNCONSCIOUS
        ? p.battleData.activeEffects.filter(keeps)
        : [];

const clears = (p: BattleParticipant, keeps?: Keeps) =>
    isFallen(p) &&
    p.battleData.activeEffects.length > keptEffects(p, keeps).length;

export function clearFallenEffects(
    participants: BattleParticipant[],
    rules?: Ruleset
): BattleParticipant[] {
    const keeps = rules
        ? ruleSystemOf(rules).conditions?.keepsWhenDown
        : undefined;

    if (!participants.some((p) => clears(p, keeps))) return participants;

    return participants.map((p) => {
        if (!clears(p, keeps)) return p;

        const freed = restoreCharm(p);

        const kept = new Set(keptEffects(freed, keeps));

        const { participant, removed } = removeEffects(
            freed,
            (e) => !kept.has(e)
        );

        // a kept effect linked to a removed one must still survive
        const cascaded = removed.filter((e) => kept.has(e));

        if (!cascaded.length) return participant;

        return withActiveEffects(participant, () =>
            freed.battleData.activeEffects.filter((e) => kept.has(e))
        );
    });
}

/** A helper who is down, reserved or gone never reaches the next turn start that would end Help. */
export function dropAbsentHelp(
    participants: BattleParticipant[]
): BattleParticipant[] {
    return participants
        .filter((p) => isFallen(p) || p.battleData.reserved || isEscaped(p))
        .reduce((ps, h) => dropHelpFrom(ps, h.basicInfo.id), participants);
}
