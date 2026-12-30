import { disengageEffect } from '../actions/effects';
import { adjustDamageDice } from '../dice/damage-roll-mods';
import { D20_PROFICIENCY, D20_SAVES } from '../saves';
import { D20_MASTERIES } from './mastery';

import type { AbilityKey } from '@/lib/constants/abilities';
import {
    type ActionFlow,
    findParticipant,
    getP,
    isActive,
    put,
    REJECT,
    resolvedAbilitiesOf,
    type StrikeRiderEffect,
    textRef,
    upsertLabeled,
    withinLimits,
} from '@/lib/utils/battle/kit';
import { diceCount } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    AttackRiderOffer,
    HitRidersCtx,
    HitRidersPlan,
    RuleSystemAttackHooks,
} from '@/lib/utils/rules/systems/types';
import { effectCover } from '@/lib/utils/systems-kit/battle';
import { adjustSpellAttack } from '@/systems/_shared/rules/d20roll/roll-mods';
import type { BattleParticipant } from '@/types/battle';
import type { TextRef } from '@/types/text';

export const CUNNING_STRIKE_LABELS: Record<StrikeRiderEffect, TextRef> = {
    poison: textRef('battleCommon.cunningStrike.poison'),
    trip: textRef('battleCommon.cunningStrike.trip'),
    withdraw: textRef('battleCommon.cunningStrike.withdraw'),
};

const CONDITION_ROUNDS = 10;

export interface CunningStrikeOffer {
    options: { effect: StrikeRiderEffect; dice: number }[];
    maxEffects: number;
    sneakKey: string;
    sneakDice: number;
}

export function cunningStrikeOffer(
    attacker: BattleParticipant,
    round: number
): CunningStrikeOffer | null {
    const abilities = resolvedAbilitiesOf(attacker);

    const sneak = abilities.find((a) => a.params?.sneakAttack);

    const params = abilities.flatMap((a) => a.params?.cunningStrike ?? []);

    if (!sneak || params.length === 0 || !withinLimits(attacker, sneak, round))
        return null;

    const dealt = sneak.effects.find((e) => e.kind === 'dealDamage');

    const sneakDice =
        dealt && typeof dealt.amount === 'string' ? diceCount(dealt.amount) : 0;

    const options = params.flatMap((p) => p.options ?? []);

    if (sneakDice === 0 || options.length === 0) return null;

    return {
        options,
        maxEffects: Math.max(1, ...params.map((p) => p.maxEffects ?? 1)),
        sneakKey: sneak.key,
        sneakDice,
    };
}

export function cunningStrikeCost(
    offer: CunningStrikeOffer | null,
    effects: StrikeRiderEffect[]
): number | TextRef {
    if (!offer) return textRef(REJECT.cunningUnavailable);

    if (new Set(effects).size !== effects.length)
        return textRef(REJECT.cunningRepeat);

    if (effects.length > offer.maxEffects)
        return textRef(REJECT.cunningMax, { max: offer.maxEffects });

    let cost = 0;

    for (const effect of effects) {
        const option = offer.options.find((o) => o.effect === effect);

        if (!option) return textRef(REJECT.cunningLocked, { effect });

        cost += option.dice;
    }

    return cost > offer.sneakDice ? textRef(REJECT.cunningDice) : cost;
}

export function toggleCunningStrike(
    selected: StrikeRiderEffect[],
    effect: StrikeRiderEffect,
    offer: CunningStrikeOffer
): StrikeRiderEffect[] {
    if (selected.includes(effect)) return selected.filter((e) => e !== effect);

    const next = offer.maxEffects === 1 ? [effect] : [...selected, effect];

    return typeof cunningStrikeCost(offer, next) === 'number' ? next : selected;
}

const SAVE_ABILITY: Record<'poison' | 'trip', AbilityKey> = {
    poison: 'constitution',
    trip: 'dexterity',
};

export const cunningStrikeDc = (attacker: BattleParticipant): number =>
    8 +
    D20_SAVES.modifiers(attacker).dexterity +
    D20_PROFICIENCY.bonus(attacker);

export function applyCunningStrikeEffects(
    flow: ActionFlow,
    attackerId: string,
    targetId: string,
    effects: StrikeRiderEffect[]
): void {
    for (const effect of effects) {
        const attacker = getP(flow, attackerId);

        if (effect === 'withdraw') {
            put(
                flow,
                upsertLabeled(
                    attacker,
                    disengageEffect(attackerId),
                    flow.ctx.round
                )
            );
            flow.messages.push(
                textRef('battleLog.cunning.withdraw', {
                    effect: CUNNING_STRIKE_LABELS.withdraw,
                    name: attacker.basicInfo.name,
                })
            );
            continue;
        }

        const target = findParticipant(flow.ps, targetId);

        if (!target || !isActive(target)) continue;

        const ability = SAVE_ABILITY[effect];

        const dc = cunningStrikeDc(attacker);

        const condition = effect === 'poison' ? 'poisoned' : 'prone';

        const save = D20_SAVES.roll({
            target,
            ability,
            dc,
            vsSpell: false,
            source: {
                creatureType: attacker.abilities.creatureType,
                conditions: [condition],
            },
            cover: effectCover(flow.ctx, attacker, target),
            participants: flow.ps,
            rules: flow.ctx.rules,
            rng: flow.ctx.rng,
        });

        const label = textRef('battleLog.cunning.label', {
            effect: CUNNING_STRIKE_LABELS[effect],
        });

        if (save.success) {
            flow.messages.push(
                textRef('battleLog.cunning.saved', {
                    label,
                    target: target.basicInfo.name,
                    dc,
                    dcOf: attackerId,
                    total: save.total,
                })
            );
            continue;
        }

        flow.messages.push(
            textRef('battleLog.cunning.failed', {
                label,
                target: target.basicInfo.name,
                dc,
                dcOf: attackerId,
                total: save.total,
            })
        );

        const r = ruleSystemOf(flow.ctx.rules).conditionSet.apply(
            flow.ps,
            targetId,
            {
                key: condition,
                rounds: CONDITION_ROUNDS,
                permanent: effect === 'trip',
                ...(effect === 'poison' && { saveEnds: { ability, dc } }),
                source: {
                    participantId: attackerId,
                    name: attacker.basicInfo.name,
                },
                sourceName: label,
                timedKey: `cunning:${effect}@${attackerId}`,
                round: flow.ctx.round,
                rules: flow.ctx.rules,
                rng: flow.ctx.rng,
            }
        );

        flow.ps = r.participants;
        flow.messages.push(...r.messages);
    }
}

function riderOffer(
    attacker: BattleParticipant,
    round: number
): AttackRiderOffer | null {
    const offer = cunningStrikeOffer(attacker, round);

    return (
        offer && {
            options: offer.options.map((o) => ({
                ...o,
                label: CUNNING_STRIKE_LABELS[o.effect],
            })),
            maxEffects: offer.maxEffects,
            sneakKey: offer.sneakKey,
            sneakDice: offer.sneakDice,
            toggle: (selected, effect) =>
                toggleCunningStrike(
                    selected as StrikeRiderEffect[],
                    effect as StrikeRiderEffect,
                    offer
                ),
        }
    );
}

function hitRiders({ attacker, round, effects }: HitRidersCtx): HitRidersPlan {
    const offer = cunningStrikeOffer(attacker, round);

    const cost = cunningStrikeCost(offer, effects as StrikeRiderEffect[]);

    return typeof cost === 'number'
        ? {
              dice: cost,
              apply: (flow, targetId, fired) => {
                  if (!offer || cost === 0 || !fired.includes(offer.sneakKey))
                      return false;

                  applyCunningStrikeEffects(
                      flow,
                      attacker.basicInfo.id,
                      targetId,
                      effects as StrikeRiderEffect[]
                  );

                  return true;
              },
          }
        : { rejected: cost, dice: 0, apply: () => false };
}

export const D20_ATTACK_HOOKS: RuleSystemAttackHooks = {
    masteries: D20_MASTERIES,
    riderOptions: riderOffer,
    hitRiders,
    adjustDamageDice,
    adjustSpellAttack,
};
