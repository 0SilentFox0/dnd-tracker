import { textRef } from '@/lib/i18n/translate/text-ref';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { withActiveEffects } from '@/lib/utils/abilities/engine/core/participants';
import { effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { weakenedAmount } from '@/lib/utils/battle/spell/numbers/weaken';
import { rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const weakenTick = (damage: number, percent: number | undefined) =>
    percent ? weakenedAmount(damage, percent) : damage;

export function applyDOTEffects(
    participant: BattleParticipant,
    {
        rules,
        rng = Math.random,
        participants = [participant],
    }: { rules: Ruleset; rng?: Rng; participants?: BattleParticipant[] },
    pick: (e: ActiveEffect) => boolean = (e) => !e.dotDamage?.tick
): {
    damage: number;
    damageTypes: string[];
    sourceId: string | null;
    damageMessages: LogLine[];
    perTurnSpent: boolean;
} {
    let damage = 0;

    let perTurnSpent = false;

    const dealt: ActiveEffect[] = [];

    const damageMessages: LogLine[] = [];

    for (const effect of participant.battleData.activeEffects) {
        if (effect.dotDamage && pick(effect)) {
            const { dice, damageType, fromSpell } = effect.dotDamage;

            const { weakenPercent } = effect.dotDamage;

            const damagePerRound = dice
                ? weakenTick(rollDice(dice, rng), weakenPercent)
                : effect.dotDamage.damagePerRound;

            const resisted = applyResistance(
                participant,
                damagePerRound,
                damageType,
                { participants, fromSpell, rules, rng, perTurnSpent }
            );

            const finalDamage = mitigateBySystem({
                target: participant,
                amount: resisted.finalDamage,
                damageType,
                source: 'dot',
                attacker: participants.find(
                    (p) => p.basicInfo.id === effect.source?.participantId
                ),
                rules,
                rng,
            }).amount;

            const raised =
                finalDamage > resisted.finalDamage &&
                finalDamage > damagePerRound;

            perTurnSpent ||= !!resisted.perTurnSpent;
            damage += finalDamage;

            if (finalDamage > 0) dealt.push(effect);

            damageMessages.push(
                finalDamage === damagePerRound || raised
                    ? textRef('battleLog.turn.dot', {
                          name: participant.basicInfo.name,
                          damage: finalDamage,
                          type: damageType,
                          effect: effectName(effect),
                      })
                    : textRef('battleLog.turn.dotReduced', {
                          name: participant.basicInfo.name,
                          damage: finalDamage,
                          base: damagePerRound,
                          type: damageType,
                          effect: effectName(effect),
                      })
            );
        }
    }

    return {
        damage,
        damageTypes: [
            ...new Set(dealt.flatMap((e) => e.dotDamage?.damageType ?? [])),
        ],
        sourceId: dealt[0]?.source?.participantId ?? null,
        damageMessages,
        perTurnSpent,
    };
}

export function applyHOTEffects(
    participant: BattleParticipant,
    participants: BattleParticipant[] = [participant]
): {
    newHp: number;
    newTempHp: number;
    healMessages: LogLine[];
} {
    let currentHp = participant.combatStats.currentHp;

    let tempHp = participant.combatStats.tempHp;

    const healMessages: LogLine[] = [];

    if (currentHp <= 0)
        return { newHp: currentHp, newTempHp: tempHp, healMessages };

    const blocked = healFlagsOf(participants, participant.basicInfo.id).blocked;

    for (const effect of participant.battleData.activeEffects) {
        if (!effect.hotHeal) continue;

        if (effect.hotHeal.temp) {
            if (effect.hotHeal.healPerRound > tempHp) {
                tempHp = effect.hotHeal.healPerRound;
                healMessages.push(
                    textRef('battleLog.turn.hotTemp', {
                        name: participant.basicInfo.name,
                        heal: tempHp,
                        effect: effectName(effect),
                    })
                );
            }

            continue;
        }

        if (blocked) continue;

        const healed = Math.min(
            participant.combatStats.maxHp,
            currentHp + effect.hotHeal.healPerRound
        );

        if (healed > currentHp)
            healMessages.push(
                textRef('battleLog.turn.hot', {
                    name: participant.basicInfo.name,
                    heal: healed - currentHp,
                    effect: effectName(effect),
                })
            );

        currentHp = healed;
    }

    return { newHp: currentHp, newTempHp: tempHp, healMessages };
}

const isRoundCounted = (e: ActiveEffect) =>
    !e.permanent &&
    !e.clock &&
    !!e.abilityEffects?.length &&
    e.effects.length === 0 &&
    e.abilityEffects.every(
        (s) =>
            s.kind === 'modifyStat' &&
            (s.stat === 'initiative' || s.stat === 'speed')
    );

export function armEffects(p: BattleParticipant): BattleParticipant {
    return withActiveEffects(p, (list) =>
        list.map((e) =>
            e.armed ||
            e.permanent ||
            e.countdownAtTurnStart ||
            e.clock ||
            isRoundCounted(e)
                ? e
                : { ...e, armed: true }
        )
    );
}

/** Ends what ran out through `removeEffects`; a tick of the rest is bookkeeping and gives nothing back. */
function countDown(
    p: BattleParticipant,
    ends: (e: ActiveEffect) => boolean,
    tick: (e: ActiveEffect) => ActiveEffect
): { participant: BattleParticipant; expired: LogLine[] } {
    return {
        participant: withActiveEffects(
            removeEffects(p, ends).participant,
            (list) => list.map(tick)
        ),
        expired: p.battleData.activeEffects.filter(ends).map(effectName),
    };
}

const ticked = (e: ActiveEffect): ActiveEffect => ({
    ...e,
    duration: e.duration - 1,
});

export function countDownRoundEffects(p: BattleParticipant): BattleParticipant {
    if (!p.battleData.activeEffects.some(isRoundCounted)) return p;

    return countDown(
        p,
        (e) => isRoundCounted(e) && e.duration <= 1,
        (e) => (isRoundCounted(e) ? ticked(e) : e)
    ).participant;
}

export const countDownAtTurnStart = (p: BattleParticipant) =>
    countDown(
        p,
        (e) => !!e.countdownAtTurnStart && e.duration <= 1,
        (e) => (e.countdownAtTurnStart ? ticked(e) : e)
    );

export const countDownAtTurnEnd = (p: BattleParticipant) =>
    countDown(
        p,
        (e) =>
            !e.clock && !!e.armed && (e.duration <= 1 || !!e.expireAtTurnEnd),
        (e) => {
            if (!e.armed || e.clock) return e;

            const { armed: _armed, ...rest } = ticked(e);

            return rest;
        }
    );

export function addActiveEffect(
    participant: BattleParticipant,
    effect: Omit<ActiveEffect, 'appliedAt'>,
    currentRound: number
): ActiveEffect[] {
    const newEffect: ActiveEffect = {
        ...effect,
        appliedAt: {
            round: currentRound,
            timestamp: new Date(),
        },
    };

    return [...participant.battleData.activeEffects, newEffect];
}
