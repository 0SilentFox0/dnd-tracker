import { isBiggerThan } from '../../../traits/size';
import { hasTalent } from '../../../traits/talents';
import type { AttackSetup } from '../setup';

import { textRef } from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import { applyDisarmMarker } from '@/systems/wfrp/rules/combat/maneuvers/disarm-marker';
import { withTradeMarker } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';

export const TRADE_TALENTS = ['beatBlade', 'disarm'] as const;

export const DISARM_MARGIN = 4;

export const TRADE_COST_PREFIX = 'battleWfrp.ui.trade.';

/** Beat Blade and Disarm: after a melee hit the attacker may give up the damage for the foe's defence or weapon; never against a bigger foe */
export function offerTrade(s: AttackSetup, r: ResolvedAttack): ResolvedAttack {
    const { attacker, target, crit, round } = s.ctx;

    if (!s.fortuneInput?.mods?.trade || !r.isHit || isBiggerThan(target, attacker))
        return r;

    const margin = r.attackRoll.margin ?? 0;

    const talent = TRADE_TALENTS.find(
        (t) =>
            hasTalent(attacker, t) &&
            (t !== 'disarm' || margin >= DISARM_MARGIN) &&
            crit?.negate?.({
                holder: attacker,
                actorId: target.basicInfo.id,
                cost: `${TRADE_COST_PREFIX}${t}`,
            })
    );

    if (!talent) return r;

    const at = round ?? 0;

    const apply = (p: Parameters<NonNullable<ResolvedAttack['targetUpdate']>>[0]) =>
        talent === 'beatBlade'
            ? withTradeMarker(p, 'beaten', attacker.basicInfo.id, at)
            : applyDisarmMarker(p, at, []);

    return {
        ...r,
        isHit: false,
        landed: true,
        lines: [
            ...r.lines,
            textRef(`battleWfrp.log.trade.${talent}`, {
                name: attacker.basicInfo.name,
                target: target.basicInfo.name,
            }),
        ],
        targetUpdate: (p) => apply(r.targetUpdate?.(p) ?? p),
        attackRoll: { ...r.attackRoll, isHit: false, isCritical: false },
    };
}

