import { isSuccess } from '../../../percentile/psych-test';
import { hasTalent } from '../../../traits/talents';
import type { OpposedResult } from '../../opposed';
import type { AttackSetup } from '../setup';

import {
    applyDamageConsequences,
    applyRawDamage,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import { hitLocation } from '@/systems/wfrp/rules/combat/damage/location';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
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

    const wound = (base: BattleParticipant): BattleParticipant => {
        if (hit.amount <= 0) return base;

        const hurt = applyRawDamage(base, hit.amount);

        const done = applyDamageConsequences({
            before: base,
            after: hurt,
            amount: hit.amount,
            rules,
            rng,
            crit: undefined,
            participants: replaceParticipant(participants, hurt),
            location,
            round: at,
            map,
        }).participant;

        return hit.afterHit?.(done, at).participant ?? done;
    };

    const guardian = participants.find(
        (p) => p.basicInfo.id === hit.redirectTo
    );

    return {
        ...r,
        ...(guardian
            ? { guardianUpdate: { id: guardian.basicInfo.id, apply: wound } }
            : {
                  attackerUpdate: (p: BattleParticipant) =>
                      wound(r.attackerUpdate?.(p) ?? p),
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
                          damage: hit.amount,
                          target: attacker.basicInfo.name,
                      }),
                  ]
                : []),
        ],
    };
}
