import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import {
    engagementJournal,
    withEngagement,
} from '@/systems/wfrp/rules/combat/engagement';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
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
                          round: 0,
                          edition,
                          sourceName: attacker.basicInfo.name,
                      }).participant
                    : prior;
            }),
    };
}
