import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { EffectApplyInput, EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import { amountSegment, damageTypeSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';
import { freeFromGrappler } from '@/lib/utils/battle/conditions/grapple-links';
import { heldBy } from '@/lib/utils/battle/participant/presence/swallow';
import { teleportBlocked } from '@/lib/utils/battle/spell/zones/teleport';
import { durationRef } from '@/lib/utils/duration/format';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ActiveEffect } from '@/types/battle';
import type { LogLine } from '@/types/text';

type LeaveMapEffect = Extract<Effect, { kind: 'leaveMap' }>;

export const describeLeaveMap = (e: LeaveMapEffect): Segment[] => [
    seg(`summary.effects.leaveMap.${e.mode}`, {
        rounds: durationOf(e.duration),
        hasEscape: e.escape ? 'yes' : 'no',
        ...(e.escape && {
            ability:
                e.escape.ability &&
                seg(`options.abilities.${e.escape.ability}`),
            dc: e.escape.dc,
        }),
        hasDot: e.dot ? 'yes' : 'no',
        hasConditions: e.conditions ? 'yes' : 'no',
        hasMax: e.maxHeld ? 'yes' : 'no',
        hasRegurgitate: e.regurgitate ? 'yes' : 'no',
        ...(e.conditions && {
            conditions: {
                join: ', ',
                items: e.conditions.map((c) => seg(`options.conditions.${c}`)),
            },
        }),
        ...(e.maxHeld && { maxHeld: e.maxHeld }),
        ...(e.regurgitate && {
            regDamage: e.regurgitate.damage,
            regDc: e.regurgitate.dc,
            regFeet: e.regurgitate.feet,
        }),
        tick: e.dot?.tick ?? 'turnStart',
        ...(e.dot && {
            amount: amountSegment(e.dot.amount),
            type: damageTypeSegment(e.dot.damageType),
        }),
    }),
];

function conditionBits(
    keys: readonly string[],
    opts: { ctx: EffectApplyInput<LeaveMapEffect>['ctx']; timedKey: string; rounds: number }
): Pick<ActiveEffect, 'effects'> & Pick<ActiveEffect, 'abilityEffects'> {
    const set = ruleSystemOf(opts.ctx.rules).conditionSet;

    const effects: ActiveEffect['effects'] = [];

    const flags: NonNullable<ActiveEffect['abilityEffects']> = [];

    for (const key of keys) {
        const input = set.effectInput(key, {
            timedKey: opts.timedKey,
            rounds: opts.rounds,
            exhaustion: '2014', // blinded/restrained never touch exhaustion
        });

        for (const m of input?.effects ?? [])
            if (!effects.some((x) => x.type === m.type)) effects.push(m);

        flags.push(...(input?.abilityEffects ?? []));
    }

    return { effects, abilityEffects: flags.length ? flags : undefined };
}

export function applyLeaveMap(
    input: EffectApplyInput<LeaveMapEffect>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    let ps = input.participants;

    const owner = findParticipant(ps, input.ownerId);

    if (!owner) return { participants: ps, messages: [] };

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (!target || !isActive(target)) continue;

        if (id === input.ownerId && effect.mode === 'engulfed') continue;

        const timedKey = `${ability.key}#${input.effectIndex}@${input.ownerId}`;

        if (
            effect.mode === 'engulfed' &&
            effect.maxHeld !== undefined &&
            heldBy(ps, input.ownerId).filter((p) => p.basicInfo.id !== id)
                .length >= effect.maxHeld
        ) {
            messages.push(
                textRef('abilityText.log.leaveMap.full', {
                    ability: abilityLabel(ability),
                    target: target.basicInfo.name,
                })
            );
            continue;
        }

        if (effect.mode !== 'engulfed') {
            const ward = teleportBlocked(
                ctx.map,
                ps,
                target,
                target.battleData.position,
                undefined,
                { rules: ctx.rules, rng: ctx.rng, round: ctx.round }
            );

            ps = ward.participants;

            if (ward.blocked) {
                messages.push(...ward.lines);
                continue;
            }
        }

        const held =
            effect.mode === 'engulfed'
                ? freeFromGrappler(target, input.ownerId)
                : target;

        const dmg = effect.dot
            ? resolveAmount(effect.dot.amount, {
                  owner,
                  target,
                  rng: ctx.rng,
                  participants: input.participants,
                  rules: ctx.rules,
              })
            : 0;

        ps = replaceParticipant(
            ps,
            upsertTimedEffect(
                held,
                {
                    timedKey,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'debuff',
                    rounds: roundsTotal,
                    stackable: false,
                    ...(effect.mode === 'engulfed' &&
                        effect.conditions &&
                        conditionBits(effect.conditions, {
                            ctx,
                            timedKey,
                            rounds: roundsTotal,
                        })),
                    offMap: {
                        mode: effect.mode,
                        ...(effect.mode === 'engulfed' && {
                            hostId: input.ownerId,
                        }),
                        ...(effect.escape && { escape: effect.escape }),
                        ...(effect.mode === 'engulfed' &&
                            effect.regurgitate && {
                                regurgitate: effect.regurgitate,
                            }),
                    },
                    ...(effect.dot &&
                        dmg > 0 && {
                            dotDamage: {
                                damagePerRound: dmg,
                                ...(typeof effect.dot.amount === 'string' && {
                                    dice: effect.dot.amount,
                                }),
                                damageType: effect.dot.damageType,
                                ...(effect.dot.tick && { tick: effect.dot.tick }),
                            },
                        }),
                },
                ctx.round
            )
        );

        messages.push(
            textRef(`abilityText.log.leaveMap.${effect.mode}`, {
                ability: abilityLabel(ability),
                target: target.basicInfo.name,
                rounds: durationRef(roundsTotal),
            })
        );
    }

    return { participants: ps, messages };
}
