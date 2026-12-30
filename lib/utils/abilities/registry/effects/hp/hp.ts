import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    eventDamage,
    eventSpellRoll,
} from '@/lib/utils/abilities/engine/core/run/events';
import { isSpellAbility } from '@/lib/utils/abilities/engine/core/spell-ability';
import { fallDamageNegated } from '@/lib/utils/abilities/engine/effects/fall-damage';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import {
    amountSegment,
    damageTypeSegment,
} from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import {
    critDoublesDice,
    doubledDice,
} from '@/lib/utils/battle/attack/crit/dice';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';
import { isLethal, lethalAmount } from '@/lib/utils/battle/damage/lethal';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { forgoDice } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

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

    if (lethal || !damageType || !abilityDamageResisted(ctx)) return { amount };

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

/** What the effect deals to one target before its resistances: rolled, forgone dice and falloff applied */
function rawDamage(
    input: EffectApplyInput<Of<'dealDamage'>>,
    {
        owner,
        target,
        index,
    }: { owner: BattleParticipant; target: BattleParticipant; index: number }
) {
    const { ability, effect, ctx } = input;

    const forgone =
        ability.params?.sneakAttack && input.event.type === 'hit'
            ? (input.event.cunningDice ?? 0)
            : 0;

    const hitEvent = input.event.type === 'hit' ? input.event : null;

    const planned = forgoDice(effect.amount, forgone);

    const doubleDice =
        typeof planned === 'string' &&
        critDoublesDice(ctx.rules, !!hitEvent?.crit);

    const rolled = resolveAmount(doubleDice ? doubledDice(planned) : planned, {
        owner,
        target,
        eventDamage: eventDamage(input.event),
        spellRoll: eventSpellRoll(input.event),
        rng: ctx.rng,
        participants: input.participants,
        rules: ctx.rules,
    });

    const lethal = isLethal(target, effect.killIfHpAtMost);

    const amount = lethal
        ? lethalAmount(target)
        : effect.falloff
          ? Math.floor(
                (rolled *
                    effect.falloff[
                        Math.min(index, effect.falloff.length - 1)
                    ]) /
                    100
            )
          : rolled;

    return { amount, lethal };
}

/** Immunity left nothing, or else the system softened the damage away */
const noDamageLine = (
    ability: Parameters<typeof abilityLabel>[0],
    target: BattleParticipant,
    {
        resisted,
        damageType,
    }: { resisted: number; damageType: string | undefined }
) =>
    resisted <= 0
        ? textRef('abilityText.log.immuneTo', {
              ability: abilityLabel(ability),
              target: target.basicInfo.name,
              type: damageType ?? '',
          })
        : textRef('abilityText.log.damage', {
              ability: abilityLabel(ability),
              target: target.basicInfo.name,
              amount: 0,
          });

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

        const { amount, lethal } = rawDamage(input, {
            owner,
            target: t,
            index,
        });

        if (amount <= 0) continue;

        const damageType = damageTypeOf(input);

        const { amount: resisted, perTurnSpent } = resistAbilityDamage(input, {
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

        const dealt = lethal
            ? resisted
            : mitigateBySystem({
                  target: t,
                  amount: resisted,
                  damageType,
                  source: ctx.damageSource ?? 'ability',
                  attacker: owner,
                  rules: ctx.rules,
                  rng: ctx.rng,
              }).amount;

        if (dealt <= 0) {
            messages.push(
                noDamageLine(ability, t, { resisted, damageType })
            );
            continue;
        }

        const after = applyRawDamage(t, dealt);

        const c = applyDamageConsequences({
            before: t,
            after,
            amount: dealt,
            damageType,
            crit: input.event.type === 'hit' ? input.event.crit : undefined,
            rules: ctx.rules,
            rng: ctx.rng,
            participants: ps,
            round: ctx.round,
            map: ctx.map,
        });

        const updated = c.participant;

        ps = replaceParticipant(c.participants, updated);
        messages.push(
            textRef('abilityText.log.damage', {
                ability: abilityLabel(ability),
                target: t.basicInfo.name,
                amount: dealt,
            }),
            ...c.messages
        );

        if (!isActive(updated))
            downed.push({ victimId: id, actorId: input.ownerId });

        events.push(
            ...damageEvents({ before: t, after }, {
                actorId: input.ownerId,
                damageType,
            })
        );
    }

    return { participants: ps, messages, downed, events };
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
