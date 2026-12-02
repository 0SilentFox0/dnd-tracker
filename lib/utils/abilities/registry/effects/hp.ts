import { amountSegment, damageTypeSegment } from '../labels';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/duration';
import {
    damageTakenEvent,
    healedEvent,
    hpPool,
} from '@/lib/utils/abilities/engine/core/event-builders';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/events';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Effect, Rounds } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import {
    critDoublesDice,
    doubledDice,
} from '@/lib/utils/battle/attack/crit-dice';
import { PERMANENT_ROUNDS } from '@/lib/utils/battle/conditions/set';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { isLethal, lethalAmount } from '@/lib/utils/battle/damage/lethal';
import { regenSuppressed } from '@/lib/utils/battle/damage/regen-guard';
import { isDying } from '@/lib/utils/battle/death-saves';
import { keepsDown } from '@/lib/utils/battle/participant/state';
import {
    applyResistance,
    hasImmunity,
    markPerTurnSpent,
} from '@/lib/utils/battle/resistance';
import { addActiveEffect } from '@/lib/utils/battle/turn/effects';
import { forgoDice } from '@/lib/utils/common/dice';
import { durationRef } from '@/lib/utils/duration/format';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export function applyDealDamage(
    input: EffectApplyInput<Of<'dealDamage'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const downed: NonNullable<EffectApplyResult['downed']> = [];

    const events: AbilityEvent[] = [];

    for (const [index, id] of input.targetIds.entries()) {
        const found = findParticipant(ps, id);

        if (!found || !isActive(found)) continue;

        let t = found;

        const forgone =
            ability.params?.sneakAttack && input.event.type === 'hit'
                ? (input.event.cunningDice ?? 0)
                : 0;

        const hitEvent =
            input.event.type === 'hit' && critDoublesDice(ctx.rules, true)
                ? input.event
                : null;

        const planned = forgoDice(effect.amount, forgone);

        const doubleDice = !!hitEvent?.crit && typeof planned === 'string';

        const rolled = resolveAmount(
            doubleDice ? doubledDice(planned) : planned,
            {
                owner,
                target: t,
                eventDamage: eventDamage(input.event),
                spellRoll: eventSpellRoll(input.event),
                rng: ctx.rng,
                participants: input.participants,
                rules: ctx.rules,
            }
        );

        const lethal = isLethal(t, effect.killIfHpAtMost);

        const amount = lethal
            ? lethalAmount(t)
            : effect.falloff
              ? Math.floor(
                    (rolled *
                        effect.falloff[
                            Math.min(index, effect.falloff.length - 1)
                        ]) /
                        100
                )
              : rolled;

        if (amount <= 0) continue;

        const damageType = effect.damageType ?? hitEvent?.damageType;

        const resisted =
            !lethal && hitEvent && damageType
                ? applyResistance(t, amount, damageType, {
                      participants: ps,
                      attackKind: hitEvent.attackKind,
                      rules: ctx.rules,
                      rng: ctx.rng,
                  })
                : null;

        const dealt = resisted ? resisted.finalDamage : amount;

        if (resisted?.perTurnSpent) {
            t = markPerTurnSpent(t);
            ps = replaceParticipant(ps, t);
        }

        if (dealt <= 0) {
            messages.push(
                textRef('abilityText.log.immuneTo', {
                    ability: ability.name,
                    target: t.basicInfo.name,
                    type: damageType ?? '',
                })
            );
            continue;
        }

        const c = applyDamageConsequences({
            before: t,
            after: applyRawDamage(t, dealt),
            amount: dealt,
            damageType,
            crit: hitEvent?.crit,
            rules: ctx.rules,
            rng: ctx.rng,
            participants: ps,
        });

        const updated = c.participant;

        ps = replaceParticipant(c.participants, updated);
        messages.push(
            textRef('abilityText.log.damage', {
                ability: ability.name,
                target: t.basicInfo.name,
                amount: dealt,
            }),
            ...c.messages
        );

        if (!isActive(updated))
            downed.push({ victimId: id, actorId: input.ownerId });

        const ev = damageTakenEvent({
                actorId: input.ownerId,
                targetId: id,
                amount: hpPool(t) - hpPool(updated),
                damageType,
            });

        if (ev) events.push(ev);
    }

    return { participants: ps, messages, downed, events };
}

export function applyHeal(
    input: EffectApplyInput<Of<'heal'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const events: AbilityEvent[] = [];

    const label =
        owner && !input.targetIds.every((id) => id === owner.basicInfo.id)
            ? `${ability.name} (${owner.basicInfo.name})`
            : ability.name;

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || (!isActive(t) && !effect.revive && !isDying(t))) continue;

        if (regenSuppressed(t, effect.unlessDamagedBy)) {
            messages.push(
                textRef('abilityText.log.regenSuppressed', {
                    label,
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        const flags = healFlagsOf(ps, id);

        if (flags.blocked) {
            messages.push(
                textRef('abilityText.log.noHealing', {
                    target: t.basicInfo.name,
                })
            );
            continue;
        }

        const amount = resolveAmount(effect.amount, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            maximize: flags.maximize,
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        const before = Math.max(0, t.combatStats.currentHp);

        const hp = Math.min(t.combatStats.maxHp, before + amount);

        if (hp <= before && isActive(t)) continue;

        const raised = hp > 0 && !keepsDown(t, ctx.rules);

        const healed = {
            ...t,
            combatStats: {
                ...t.combatStats,
                currentHp: hp,
                status: raised ? CombatStatus.ACTIVE : t.combatStats.status,
            },
        };

        ps = replaceParticipant(
            ps,
            raised
                ? (ruleSystemOf(ctx.rules).combat.onRevived?.(healed) ?? healed)
                : healed
        );
        messages.push(
            isActive(t)
                ? textRef('abilityText.log.heal', {
                      label,
                      target: t.basicInfo.name,
                      amount: hp - before,
                  })
                : textRef('abilityText.log.revive', {
                      label,
                      target: t.basicInfo.name,
                      hp,
                  })
        );

        const ev = healedEvent({
                actorId: input.ownerId,
                targetId: id,
                amount: hp - before,
            });

        if (ev) events.push(ev);
    }

    return { participants: ps, messages, events };
}

const linkedConditionId = (
    target: BattleParticipant,
    abilityKey: string,
    ownerId: string
) =>
    target.battleData.activeEffects.find(
        (e) =>
            e.type === 'condition' &&
            e.abilityKey?.startsWith(`${abilityKey}#`) &&
            e.source?.participantId === ownerId
    )?.id;

export function applyDot(
    input: EffectApplyInput<Of<'dot'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    const fromSpell = input.event.type === 'spellCast';

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        if (
            hasImmunity(t, effect.damageType, { participants: ps, fromSpell })
        ) {
            messages.push(
                textRef('abilityText.log.immuneTo', {
                    ability: ability.name,
                    target: t.basicInfo.name,
                    type: effect.damageType,
                })
            );
            continue;
        }

        const dmg = resolveAmount(effect.damagePerRound, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (dmg <= 0) continue;

        const linkedTo = effect.linkedToCondition
            ? linkedConditionId(t, ability.key, input.ownerId)
            : undefined;

        if (effect.linkedToCondition && !linkedTo) continue;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                t,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(
                        findParticipant(input.participants, input.ownerId),
                        ability
                    ),
                    name: ability.name,
                    type: 'debuff',
                    linkedTo,
                    rounds: roundsTotal,
                    stackable: ability.stackable === true,
                    maxStacks: ability.maxStacks,
                    dotDamage: {
                        damagePerRound: dmg,
                        ...(typeof effect.damagePerRound === 'string' && {
                            dice: effect.damagePerRound,
                        }),
                        damageType: effect.damageType,
                        ...(fromSpell && { fromSpell: true }),
                    },
                },
                ctx.round
            )
        );
        messages.push(
            textRef('abilityText.log.dot', {
                ability: ability.name,
                type: effect.damageType,
                amount: dmg,
                target: t.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}

export function applyTempHp(
    input: EffectApplyInput<Of<'tempHp'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        const amount = resolveAmount(effect.amount, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (amount <= t.combatStats.tempHp) continue;

        ps = replaceParticipant(ps, {
            ...t,
            combatStats: { ...t.combatStats, tempHp: amount },
        });
        messages.push(
            textRef('abilityText.log.tempHp', {
                ability: ability.name,
                target: t.basicInfo.name,
                amount,
            })
        );
    }

    return { participants: ps, messages };
}

export function applyMaxHpBoost(
    input: EffectApplyInput<Of<'maxHpBoost'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t) continue;

        if (effect.reduce ? t.combatStats.status === CombatStatus.DEAD : !isActive(t))
            continue;

        const amount = resolveAmount(effect.amount, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (amount <= 0) continue;

        if (effect.reduce) {
            const cut = Math.min(amount, t.combatStats.maxHp - 1);

            if (cut <= 0) continue;

            const newMax = t.combatStats.maxHp - cut;

            ps = replaceParticipant(ps, {
                ...t,
                combatStats: {
                    ...t.combatStats,
                    maxHp: newMax,
                    currentHp: Math.min(t.combatStats.currentHp, newMax),
                },
                battleData: {
                    ...t.battleData,
                    activeEffects: addActiveEffect(
                        t,
                        {
                            id: `${ability.key}#${input.effectIndex}:${t.battleData.activeEffects.length}`,
                            name: ability.name,
                            type: 'debuff',
                            effects: [],
                            maxHpReduced: cut,
                            duration: effect.duration
                                ? durationRounds(
                                      effect.duration,
                                      owner,
                                      ctx.rng
                                  )
                                : PERMANENT_ROUNDS,
                            ...(!effect.duration && { permanent: true }),
                            source: effectSource(owner, ability),
                        },
                        ctx.round
                    ),
                },
            });
            messages.push(
                textRef('abilityText.log.maxHpReduced', {
                    ability: ability.name,
                    target: t.basicInfo.name,
                    amount: cut,
                })
            );
            continue;
        }

        ps = replaceParticipant(ps, {
            ...t,
            combatStats: {
                ...t.combatStats,
                maxHp: t.combatStats.maxHp + amount,
                currentHp: t.combatStats.currentHp + amount,
            },
        });
        messages.push(
            textRef('abilityText.log.maxHpBoost', {
                ability: ability.name,
                target: t.basicInfo.name,
                amount,
            })
        );
    }

    return { participants: ps, messages };
}

export function applyHot(
    input: EffectApplyInput<Of<'hot'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    if (!owner) return { participants: ps, messages: [] };

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !isActive(t)) continue;

        const heal = resolveAmount(effect.healPerRound, {
            owner,
            target: t,
            eventDamage: eventDamage(input.event),
            spellRoll: eventSpellRoll(input.event),
            rng: ctx.rng,
            participants: input.participants,
            rules: ctx.rules,
        });

        if (heal <= 0) continue;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                t,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'buff',
                    rounds: roundsTotal,
                    stackable: ability.stackable === true,
                    maxStacks: ability.maxStacks,
                    hotHeal: {
                        healPerRound: heal,
                        ...(effect.temp && { temp: true as const }),
                    },
                },
                ctx.round
            )
        );
        messages.push(
            textRef(
                effect.temp
                    ? 'abilityText.log.hotTemp'
                    : 'abilityText.log.hot',
                {
                    ability: ability.name,
                    amount: heal,
                    target: t.basicInfo.name,
                    rounds: durationRef(roundsTotal),
                }
            )
        );
    }

    return { participants: ps, messages };
}

const rounds = (e: { duration?: { rounds: Rounds } }) =>
    durationOf(e.duration);

export const describeDealDamage = (e: Of<'dealDamage'>): Segment[] => [
    seg('summary.effects.dealDamage', {
        amount: amountSegment(e.amount),
        hasType: e.damageType ? 'yes' : 'no',
        ...(e.damageType && { type: damageTypeSegment(e.damageType) }),
        hasFalloff: e.falloff ? 'yes' : 'no',
        ...(e.falloff && { falloff: e.falloff.join('% → ') }),
    }),
];

export const describeHeal = (e: Of<'heal'>): Segment[] => [
    seg('summary.effects.heal', {
        revive: e.revive ? 'yes' : 'no',
        amount: amountSegment(e.amount),
    }),
];

export const describeMaxHpBoost = (e: Of<'maxHpBoost'>): Segment[] =>
    e.reduce
        ? [
              seg('summary.effects.maxHpReduce', {
                  amount: amountSegment(e.amount),
                  fromDamage: e.fromDamageDealt ? 'yes' : 'no',
                  hasDuration: e.duration ? 'yes' : 'no',
                  ...(e.duration && { rounds: rounds(e) }),
              }),
          ]
        : [
              seg('summary.effects.maxHpBoost', {
                  amount: amountSegment(e.amount),
              }),
          ];

export const describeTempHp = (e: Of<'tempHp'>): Segment[] => [
    seg('summary.effects.tempHp', { amount: amountSegment(e.amount) }),
];

export const describeDot = (e: Of<'dot'>): Segment[] => [
    seg('summary.effects.dot', {
        type: damageTypeSegment(e.damageType),
        amount: amountSegment(e.damagePerRound),
        rounds: rounds(e),
        linked: e.linkedToCondition ? 'yes' : 'no',
    }),
];

export const describeHot = (e: Of<'hot'>): Segment[] => [
    seg(e.temp ? 'summary.effects.hotTemp' : 'summary.effects.hot', {
        amount: amountSegment(e.healPerRound),
        rounds: rounds(e),
    }),
];
