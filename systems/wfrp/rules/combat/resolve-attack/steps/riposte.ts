import { isSuccess } from '../../../percentile/psych-test';
import { hasTalent } from '../../../traits/talents';
import { hitLocation } from '../../location';
import { mitigateWfrpDamage } from '../../mitigate';
import type { OpposedResult } from '../../opposed';
import type { AttackSetup } from '../setup';

import {
    applyDamageConsequences,
    applyRawDamage,
    replaceParticipant,
    splitGuardedDamage,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

/** Riposte: the defender won the opposed parry, so the attacker takes the parrying weapon's damage (no critical, no Fate) */
export function withRiposte(
    s: AttackSetup,
    r: ResolvedAttack,
    o: OpposedResult,
    weapon: BattleAttack | undefined,
    unopposed: boolean
): ResolvedAttack {
    const { attacker, target, rng, rules, map, participants, round } = s.ctx;

    if (
        s.gear !== 'canon' ||
        !weapon ||
        unopposed ||
        o.attackerWon ||
        o.defender.kind !== 'parry' ||
        !isSuccess(o.defender.outcome) ||
        !hasTalent(target, 'riposte')
    )
        return r;

    const location = hitLocation(o.defender.rawRoll, s.split);

    const hit = mitigateWfrpDamage({
        attacker: target,
        target: attacker,
        weapon: weapon.damageBonus ?? 0,
        amount: 1,
        margin: Math.max(0, -o.netSl),
        location,
        crit: false,
        attackRoll: o.defender.roll,
        attack: weapon,
        rng,
        rules,
        map,
        participants,
        offTurn: true,
    });

    const at = round ?? 0;

    const wound =
        (amount: number, afterHit: typeof hit.afterHit) =>
        (base: BattleParticipant): BattleParticipant => {
            if (amount <= 0) return base;

            const hurt = applyRawDamage(base, amount);

            const done = applyDamageConsequences({
                before: base,
                after: hurt,
                amount,
                rules,
                rng,
                crit: undefined,
                participants: replaceParticipant(participants, hurt),
                location,
                round: at,
                map,
                guardSettled: true,
            }).participant;

            return afterHit?.(done, at).participant ?? done;
        };

    const redirected = participants.find(
        (p) => p.basicInfo.id === hit.redirectTo
    );

    const split = redirected
        ? undefined
        : splitGuardedDamage(participants, attacker.basicInfo.id, hit.amount);

    const guardian =
        redirected ??
        participants.find((p) => p.basicInfo.id === split?.guardianId);

    const own = redirected ? 0 : (split?.targetDamage ?? hit.amount);

    const share = redirected ? hit.amount : (split?.guardianDamage ?? 0);

    return {
        ...r,
        ...(!redirected && {
            attackerUpdate: (p: BattleParticipant) =>
                wound(own, hit.afterHit)(r.attackerUpdate?.(p) ?? p),
        }),
        ...(guardian && {
            guardianUpdate: {
                id: guardian.basicInfo.id,
                apply: wound(share, redirected && hit.afterHit),
            },
        }),
        lines: [
            ...r.lines,
            textRef('battleWfrp.log.riposte', {
                name: target.basicInfo.name,
                attacker: attacker.basicInfo.name,
                amount: hit.amount,
            }),
            ...(guardian
                ? [
                      textRef('battleLog.attack.guard', {
                          guardian: guardian.basicInfo.name,
                          damage: share,
                          target: attacker.basicInfo.name,
                      }),
                  ]
                : []),
        ],
    };
}
