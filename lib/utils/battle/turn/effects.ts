import { textRef } from '@/lib/i18n/text-ref';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { effectName } from '@/lib/utils/battle/common/terms';
import { restoreMaxHp } from '@/lib/utils/battle/conditions/query';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { weakenedAmount } from '@/lib/utils/battle/spell/weaken';
import { rollDice } from '@/lib/utils/common/dice';
import { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const weakenTick = (damage: number, percent: number | undefined) =>
    percent ? weakenedAmount(damage, percent) : damage;

export function applyDOTEffects(
    participant: BattleParticipant,
    participants: BattleParticipant[] = [participant],
    rng: () => number = Math.random,
    pick: (e: ActiveEffect) => boolean = (e) => !e.dotDamage?.tick
): { newHp: number; damageMessages: LogLine[] } {
    let currentHp = participant.combatStats.currentHp;

    const damageMessages: LogLine[] = [];

    for (const effect of participant.battleData.activeEffects) {
        if (effect.dotDamage && pick(effect)) {
            const { dice, damageType, fromSpell } = effect.dotDamage;

            const { weakenPercent } = effect.dotDamage;

            const damagePerRound = dice
                ? weakenTick(rollDice(dice, rng), weakenPercent)
                : effect.dotDamage.damagePerRound;

            const { finalDamage } = applyResistance(
                participant,
                damagePerRound,
                damageType,
                { participants, fromSpell }
            );

            currentHp = Math.max(0, currentHp - finalDamage);
            damageMessages.push(
                finalDamage === damagePerRound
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
        newHp: currentHp,
        damageMessages,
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
    !!e.abilityEffects?.length &&
    e.effects.length === 0 &&
    e.abilityEffects.every(
        (s) =>
            s.kind === 'modifyStat' &&
            (s.stat === 'initiative' || s.stat === 'speed')
    );

export function armEffects(effects: ActiveEffect[]): ActiveEffect[] {
    return effects.map((e) =>
        e.armed || e.permanent || e.countdownAtTurnStart || isRoundCounted(e)
            ? e
            : { ...e, armed: true }
    );
}

export function countDownRoundEffects(p: BattleParticipant): BattleParticipant {
    if (!p.battleData.activeEffects.some(isRoundCounted)) return p;

    const activeEffects = p.battleData.activeEffects.flatMap((e) =>
        !isRoundCounted(e)
            ? [e]
            : e.duration <= 1
              ? []
              : [{ ...e, duration: e.duration - 1 }]
    );

    const removed = p.battleData.activeEffects.filter(
        (e) => !activeEffects.some((a) => a.id === e.id)
    );

    return restoreMaxHp(
        { ...p, battleData: { ...p.battleData, activeEffects } },
        removed
    );
}

function dropLinked(
    kept: ActiveEffect[],
    expired: ActiveEffect[]
): ActiveEffect[] {
    const gone = new Set(expired.map((e) => e.id));

    return kept.filter((e) => !e.linkedTo || !gone.has(e.linkedTo));
}

export function countDownAtTurnStart(effects: ActiveEffect[]): {
    kept: ActiveEffect[];
    expired: LogLine[];
} {
    const kept: ActiveEffect[] = [];

    const expired: LogLine[] = [];

    const ended: ActiveEffect[] = [];

    for (const e of effects) {
        if (!e.countdownAtTurnStart) kept.push(e);
        else if (e.duration <= 1) {
            expired.push(effectName(e));
            ended.push(e);
        } else kept.push({ ...e, duration: e.duration - 1 });
    }

    return { kept: dropLinked(kept, ended), expired };
}

export function decreaseEffectDurations(participant: BattleParticipant): {
    updatedEffects: ActiveEffect[];
    expiredEffects: LogLine[];
} {
    const updatedEffects: ActiveEffect[] = [];

    const expiredEffects: LogLine[] = [];

    const ended: ActiveEffect[] = [];

    for (const effect of participant.battleData.activeEffects) {
        if (!effect.armed) {
            updatedEffects.push(effect);
            continue;
        }

        const newDuration = effect.duration - 1;

        if (newDuration <= 0 || effect.expireAtTurnEnd) {
            expiredEffects.push(effectName(effect));
            ended.push(effect);
        } else {
            const { armed: _armed, ...rest } = effect;

            updatedEffects.push({ ...rest, duration: newDuration });
        }
    }

    return {
        updatedEffects: dropLinked(updatedEffects, ended),
        expiredEffects,
    };
}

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
