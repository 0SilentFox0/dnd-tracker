import { amountSegment, damageTypeSegment } from '../labels';
import { canBeHealed, healPoolShares } from './heal-pool';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/amount';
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
import { fallDamageNegated } from '@/lib/utils/abilities/engine/effects/fall-damage';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import {
    critDoublesDice,
    doubledDice,
} from '@/lib/utils/battle/attack/crit-dice';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { isLethal, lethalAmount } from '@/lib/utils/battle/damage/lethal';
import { regenSuppressed } from '@/lib/utils/battle/damage/regen-guard';
import { keepsDown } from '@/lib/utils/battle/participant/state';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { weakenedAmount } from '@/lib/utils/battle/spell/weaken';
import { forgoDice } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

const isSpellAbility = (ability: EffectApplyInput['ability']) =>
    ability.key.startsWith('spell:');

const abilityDamageResisted = ({
    rules,
}: EffectApplyInput<Of<'dealDamage'>>['ctx']): boolean =>
    !!ruleSystemOf(rules).combat.resistsAbilityDamage?.(rules);

const damageTypeOf = ({
    event,
    effect,
    ctx,
}: EffectApplyInput<Of<'dealDamage'>>): string | undefined =>
    effect.damageType ??
    (event.type === 'hit' && abilityDamageResisted(ctx)
        ? event.damageType
        : undefined);

function resistAbilityDamage(
    { event, ability, ctx }: EffectApplyInput<Of<'dealDamage'>>,
    hit: {
        target: BattleParticipant;
        attacker: BattleParticipant;
        participants: BattleParticipant[];
        amount: number;
        damageType?: string;
        lethal: boolean;
    }
): { amount: number; perTurnSpent?: boolean } {
    const { target, attacker, participants, amount, damageType, lethal } = hit;

    if (lethal || !damageType || !abilityDamageResisted(ctx))
        return { amount };

    const { finalDamage, perTurnSpent } = applyResistance(
        target,
        amount,
        damageType,
        {
            participants,
            attackKind: event.type === 'hit' ? event.attackKind : undefined,
            fromSpell: isSpellAbility(ability),
            school: event.type === 'spellCast' ? event.school : undefined,
            rules: ctx.rules,
            rng: ctx.rng,
            attacker,
        }
    );

    return { amount: finalDamage, perTurnSpent };
}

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

        if (fallDamageNegated(ps, id, effect)) continue;

        let t = found;

        const forgone =
            ability.params?.sneakAttack && input.event.type === 'hit'
                ? (input.event.cunningDice ?? 0)
                : 0;

        const hitEvent = input.event.type === 'hit' ? input.event : null;

        const planned = forgoDice(effect.amount, forgone);

        const doubleDice =
            typeof planned === 'string' &&
            critDoublesDice(ctx.rules, !!hitEvent?.crit);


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

        const damageType = damageTypeOf(input);

        const { amount: dealt, perTurnSpent } = resistAbilityDamage(input, {
            target: t,
            attacker: owner,
            participants: ps,
            amount,
            damageType,
            lethal,
        });

        if (perTurnSpent) {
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

    const shares = effect.pool ? healPoolShares(input, owner) : null;

    // eventDamage is already cut by suppression
    const fromEventDamage =
        typeof effect.amount === 'object' &&
        'percentOf' in effect.amount &&
        effect.amount.percentOf === 'eventDamage';

    const label =
        owner && !input.targetIds.every((id) => id === owner.basicInfo.id)
            ? `${ability.name} (${owner.basicInfo.name})`
            : ability.name;

    for (const id of input.targetIds) {
        const t = findParticipant(ps, id);

        if (!t || !canBeHealed(t, effect)) continue;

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

        const rolled = shares
            ? (shares.get(id) ?? 0)
            : resolveAmount(effect.amount, {
                  owner,
                  target: t,
                  eventDamage: eventDamage(input.event),
                  spellRoll: eventSpellRoll(input.event),
                  maximize: flags.maximize,
                  rng: ctx.rng,
                  participants: input.participants,
                  rules: ctx.rules,
              });

        const amount =
            input.weaken && !fromEventDamage
                ? weakenedAmount(rolled, input.weaken)
                : rolled;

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
                fromSpell:
                    input.event.type === 'spellCast' ||
                    isSpellAbility(input.ability),
            });

        if (ev) events.push(ev);
    }

    return { participants: ps, messages, events };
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


export const describeDealDamage = (e: Of<'dealDamage'>): Segment[] => [
    seg('summary.effects.dealDamage', {
        amount: amountSegment(e.amount),
        hasType: e.damageType ? 'yes' : 'no',
        ...(e.damageType && { type: damageTypeSegment(e.damageType) }),
        hasFalloff: e.falloff ? 'yes' : 'no',
        ...(e.falloff && { falloff: e.falloff.join('% → ') }),
        fall: e.fall ? 'yes' : 'no',
    }),
];

export const describeHeal = (e: Of<'heal'>): Segment[] => [
    seg('summary.effects.heal', {
        revive: e.revive ? 'yes' : 'no',
        amount: amountSegment(e.amount),
        pool: e.pool ? 'yes' : 'no',
        upcast: e.upcastAmount ?? 0,
    }),
];

export const describeTempHp = (e: Of<'tempHp'>): Segment[] => [
    seg('summary.effects.tempHp', { amount: amountSegment(e.amount) }),
];
