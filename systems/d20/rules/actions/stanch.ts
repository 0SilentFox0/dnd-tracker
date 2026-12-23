import { selfOrAllyWith } from './self-or-ally';

import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { Ruleset } from '@/lib/utils/battle/kit';
import {
    applyRollUses,
    findParticipant,
    removeEffects,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import { rollCheck } from '@/systems/d20/rules/checks/roll-check';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export const stanchableEffect = (p: BattleParticipant): ActiveEffect | undefined =>
    p.battleData.activeEffects.find((e) => e.dotDamage?.endCheck);

export const stanchTargets = (
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined
): BattleParticipant[] =>
    selfOrAllyWith(actor, participants, map, (p) => !!stanchableEffect(p));

export function runStanch(input: {
    actor: BattleParticipant;
    participants: BattleParticipant[];
    targetId?: string;
    rules: Ruleset;
    rng: () => number;
    round: number;
    map: BattleMapConfig | null;
}): { participants: BattleParticipant[]; messages: LogLine[] } {
    const { actor, rules, rng, round, map } = input;

    let ps = input.participants;

    const held = findParticipant(ps, input.targetId ?? actor.basicInfo.id) ?? actor;

    const effect = stanchableEffect(held);

    const check = effect?.dotDamage?.endCheck;

    if (!effect || !check) return { participants: ps, messages: [] };

    const roll = rollCheck({
        actor,
        subject: { skill: check.skill as SkillKey },
        participants: ps,
        rules,
        rng,
        round,
        needed: check.dc,
        map,
    });

    if (roll.uses) ps = applyRollUses(ps, roll.uses, round);

    const success = roll.total >= check.dc;

    const target = findParticipant(ps, held.basicInfo.id);

    if (success && target)
        ps = replaceParticipant(
            ps,
            removeEffects(target, (e) => e.id === effect.id).participant
        );

    return {
        participants: ps,
        messages: [
            textRef(
                success
                    ? 'battleActions.core.stanchStopped'
                    : 'battleActions.core.stanchFailed',
                {
                    target: held.basicInfo.name,
                    effect: effect.name,
                    total: roll.total,
                    dc: check.dc,
                }
            ),
            ...(roll.rollModLines ?? []),
        ],
    };
}
