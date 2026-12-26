import { canBeHealed, healPoolShares } from './heal-pool';
import type { Of } from './hp';

import { CombatStatus } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { healedEvent } from '@/lib/utils/abilities/engine/core/run/event-builders';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/run/events';
import { isSpellAbility } from '@/lib/utils/abilities/engine/core/spell-ability';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { regenSuppressed } from '@/lib/utils/battle/damage/regen-guard';
import { keepsDown } from '@/lib/utils/battle/participant/state';
import { weakenedAmount } from '@/lib/utils/battle/spell/numbers/weaken';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { LogLine } from '@/types/text';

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
                ability: abilityLabel(ability),
                target: t.basicInfo.name,
                amount,
            })
        );
    }

    return { participants: ps, messages };
}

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
