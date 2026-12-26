import { textRef } from '@/lib/i18n/translate/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { hitRidersOf } from '@/lib/utils/battle/spell/cast/effect-queries';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';

interface HitRiderInput {
    flow: ActionFlow;
    effects: SpellEffect[];
    casterId: string;
    targetIds: string[];
    ability: ResolvedAbility;
    saveDc: number | undefined;
    round: number;
    upcastSteps?: number;
}

const DICE_COUNT = /^(\d+)d(\d+)$/;

function riderDice(
    effect: Extract<SpellEffect, { kind: 'hitRider' }>,
    steps: number
): string {
    const m = DICE_COUNT.exec(effect.extraDice);

    if (!m || Number(m[1]) === 0 || !effect.upcastDice || steps <= 0)
        return effect.extraDice;

    const count = Math.min(
        Number(m[1]) + effect.upcastDice * steps,
        effect.maxDice ?? Infinity
    );

    return `${count}d${m[2]}`;
}

const scaleRiderEffect = (
    e: NonRandomEffect,
    extra: number
): NonRandomEffect => {
    if (extra <= 0) return e;

    const bump = (dice: unknown) => {
        const m = typeof dice === 'string' ? DICE_COUNT.exec(dice) : null;

        return m ? `${Number(m[1]) + extra}d${m[2]}` : dice;
    };

    if (e.kind === 'dot')
        return {
            ...e,
            damagePerRound: bump(e.damagePerRound) as typeof e.damagePerRound,
        };

    if (e.kind === 'dealDamage')
        return { ...e, amount: bump(e.amount) as typeof e.amount };

    return e;
};

export function applyHitRiders({
    flow,
    effects,
    casterId,
    targetIds,
    ability,
    saveDc,
    round,
    upcastSteps = 0,
}: HitRiderInput): void {
    for (const { effect, index } of hitRidersOf(effects)) {
        const extraDice = riderDice(effect, upcastSteps);

        const extra = (effect.upcastDice ?? 0) * upcastSteps;

        const scaled = (list: NonRandomEffect[]) =>
            list.map((e) => scaleRiderEffect(e, extra));

        const rounds = durationRounds(
            effect.duration,
            findParticipant(flow.ps, casterId),
            flow.ctx.rng
        );

        const holders =
            effect.target === 'eventTarget' ? targetIds : [casterId];

        for (const id of holders) {
            const holder = findParticipant(flow.ps, id);

            if (!holder) continue;

            const owner = findParticipant(flow.ps, casterId);

            const next = upsertTimedEffect(
                holder,
                {
                    timedKey: `${ability.key}#${index}@${casterId}`,
                    name: ability.name,
                    type: 'buff',
                    rounds,
                    stackable: false,
                    source: effectSource(owner, ability),
                    ...(effect.expireAtTurnEnd && {
                        until: 'turnEnd' as const,
                    }),
                    hitRider: {
                        attackKind: effect.attackKind,
                        extraDice,
                        damageType: effect.damageType,
                        chargesLeft: effect.charges,
                        casterId,
                        ...(effect.consumeOnMiss && { consumeOnMiss: true }),
                        ...(effect.save && {
                            save: {
                                ability: effect.save.ability,
                                ...(saveDc !== undefined && { dc: saveDc }),
                                onFail: scaled(effect.save.onFail),
                                ...(effect.save.saveModeIf && {
                                    saveModeIf: effect.save.saveModeIf,
                                }),
                            },
                        }),
                        ...(effect.onHit && { onHit: scaled(effect.onHit) }),
                        ...(effect.extraVs && { extraVs: effect.extraVs }),
                    },
                },
                round
            );

            flow.ps = replaceParticipant(flow.ps, next);
            flow.messages.push(
                textRef('battleLog.spellFx.riderCharges', {
                    holder: holder.basicInfo.name,
                    ability: ability.name,
                    charges: effect.charges,
                    dice: extraDice,
                    type: effect.damageType,
                })
            );
        }
    }
}
