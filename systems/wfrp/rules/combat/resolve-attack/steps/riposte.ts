import { isSuccess } from '../../../traits/psych-test';
import { hasTalent } from '../../../traits/talents';
import { hitLocation } from '../../location';
import { mitigateWfrpDamage } from '../../mitigate';
import type { OpposedResult } from '../../opposed';
import type { AttackSetup } from '../setup';

import {
    applyDamageConsequences,
    applyRawDamage,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import type { BattleAttack } from '@/types/battle';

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

    const win = { weapon, sl: -o.netSl, rawRoll: o.defender.rawRoll, roll: o.defender.roll };

    const location = hitLocation(win.rawRoll, s.split);

    const hit = mitigateWfrpDamage({
        attacker: target,
        target: attacker,
        weapon: win.weapon.damageBonus ?? 0,
        amount: 1,
        margin: Math.max(0, win.sl),
        location,
        crit: false,
        attackRoll: win.roll,
        attack: win.weapon,
        rng,
        rules,
        map,
        participants,
        offTurn: true,
    });

    const at = round ?? 0;

    return {
        ...r,
        attackerUpdate: (p) => {
            const base = r.attackerUpdate?.(p) ?? p;

            if (hit.amount <= 0) return base;

            const hurt = applyRawDamage(base, hit.amount);

            const done = applyDamageConsequences({
                before: base,
                after: hurt,
                amount: hit.amount,
                rules,
                rng,
                participants: replaceParticipant(participants, hurt),
                location,
                round: at,
                map,
            }).participant;

            return hit.afterHit?.(done, at).participant ?? done;
        },
        lines: [
            ...r.lines,
            textRef('battleWfrp.log.riposte', {
                name: target.basicInfo.name,
                attacker: attacker.basicInfo.name,
                amount: hit.amount,
            }),
        ],
    };
}
