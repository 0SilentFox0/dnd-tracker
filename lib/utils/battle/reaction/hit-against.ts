import type { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { type ActionFlow, getP } from '@/lib/utils/battle/common/action-flow';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { StaticEffect } from '@/types/abilities';

interface HitAgainstArgs {
    attackerId: string;
    targetId: string;
    attackKind: AttackType;
    spellAttack?: boolean;
    total: number;
    defense: number;
    fumble: boolean;
    attackerExtra?: StaticEffect[];
    targetExtra?: StaticEffect[];
}

/** null = no reaction happened: keep the original verdict */
export function reactToHit(
    flow: ActionFlow,
    args: HitAgainstArgs
): { isHit: boolean; defense: number } | null {
    const rejudge = ruleSystemOf(flow.ctx.rules).combat.rejudgeHit;

    const react = flow.ctx.crit?.react;

    if (!rejudge || !react) return null;

    const { attackerId, targetId, total, defense } = args;

    const applied = react(flow, {
        on: 'hitAgainst',
        attackerId,
        targetId,
        attackKind: args.attackKind,
        spellAttack: args.spellAttack,
        total,
        defense,
    });

    if (!applied?.reacted.length) return null;

    const r = rejudge({
        total,
        critical: false,
        fumble: args.fumble,
        attackerId,
        target: getP(flow, targetId),
        participants: flow.ps,
        attackerExtra: args.attackerExtra,
        targetExtra: [
            ...(args.targetExtra ?? []),
            ...(applied.modifiers[targetId] ?? []),
        ],
    });

    if (!r.isHit)
        flow.messages.push(
            textRef('battleLog.reaction.turnedMiss', {
                target: getP(flow, targetId).basicInfo.name,
                attacker: getP(flow, attackerId).basicInfo.name,
                total,
                defense: r.defenseValue,
            })
        );

    return { isHit: r.isHit, defense: r.defenseValue };
}
