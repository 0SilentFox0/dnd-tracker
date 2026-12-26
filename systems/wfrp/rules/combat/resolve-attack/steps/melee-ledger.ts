import { AttackType } from '@/lib/constants/battle';
import { attackKindOf, textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import {
    engagementJournal,
    withEngagement,
} from '@/systems/wfrp/rules/combat/movement/engagement';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

export function withMeleeLedger(
    ctx: ResolveAttackCtx,
    r: ResolvedAttack
): ResolvedAttack {
    if (
        !engagementJournal(ctx.rules) ||
        attackKindOf(ctx.attack.type) !== AttackType.MELEE
    )
        return r;

    const { attacker, target } = ctx;

    const grapple =
        r.isHit &&
        FORTUNE_INPUT.read(ctx.system)?.mods?.grapple === true &&
        wfrpState(target).grapple?.with !== attacker.basicInfo.id;

    const edition = editionOf(ctx.rules);

    const linked = (
        p: BattleParticipant,
        otherId: string,
        holder: boolean,
        own?: (q: BattleParticipant) => BattleParticipant
    ) => {
        const engaged = withEngagement(own ? own(p) : p, otherId);

        return grapple
            ? withWfrpState(engaged, { grapple: { with: otherId, holder } })
            : engaged;
    };

    return {
        ...r,
        ...(grapple && {
            isHit: false,
            landed: true as const,
            attackRoll: { ...r.attackRoll, isHit: false },
            lines: [
                ...r.lines,
                textRef('battleWfrp.log.grappled', {
                    name: attacker.basicInfo.name,
                    target: target.basicInfo.name,
                }),
            ],
        }),
        attackerUpdate: (p) =>
            linked(p, target.basicInfo.id, true, r.attackerUpdate),
        targetUpdate: (p) =>
            linked(p, attacker.basicInfo.id, false, (q) => {
                const prior = r.targetUpdate?.(q) ?? q;

                return grapple
                    ? applyWfrpConditionTo(prior, {
                          key: 'entangled',
                          round: ctx.round ?? 0,
                          edition,
                          sourceName: attacker.basicInfo.name,
                          rng: ctx.rng,
                      }).participant
                    : prior;
            }),
    };
}
