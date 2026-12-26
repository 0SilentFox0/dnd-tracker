import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    countMarks,
    markKey,
} from '@/lib/utils/abilities/engine/effects/marks';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { each } from '@/lib/utils/abilities/registry/effects/each';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export function applyMark(
    input: EffectApplyInput<Of<'mark'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const counts: number[] = [];

    const heldDie = ruleSystemOf(ctx.rules).combat.heldDie;

    const die =
        !heldDie || effect.amount === undefined || !owner
            ? 0
            : heldDie.sizeOf(
                  effect.amount,
                  typeof effect.amount === 'string'
                      ? 0
                      : resolveAmount(effect.amount, {
                            owner,
                            rng: ctx.rng,
                            participants: input.participants,
                            rules: ctx.rules,
                        })
              );

    return each(
        input,
        (p) => {
            const next = upsertTimedEffect(
                p,
                {
                    timedKey: markKey(effect.markId),
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: die > 0 || effect.positive ? 'buff' : 'debuff',
                    rounds: roundsTotal,
                    stackable: die === 0,
                    countdownAtTurnStart: true,
                    ...(heldDie &&
                        die > 0 && {
                            effects: [{ type: heldDie.effectType, value: die }],
                        }),
                },
                ctx.round
            );

            counts.push(countMarks(next, effect.markId, input.ownerId));

            return next;
        },
        (names) =>
            textRef('abilityText.log.mark', {
                ability: abilityLabel(ability),
                target: names,
                hasCount: String(counts.length === 1),
                count: counts[0] ?? '',
            })
    );
}

export function applyRemoveMark(
    input: EffectApplyInput<Of<'removeMark'>>
): EffectApplyResult {
    const { ability, effect } = input;

    return each(
        input,
        (p) => {
            const { participant, removed } = removeEffects(
                p,
                (e) => e.abilityKey === markKey(effect.markId)
            );

            return removed.length ? participant : null;
        },
        (names) =>
            textRef('abilityText.log.removeMark', {
                ability: abilityLabel(ability),
                target: names,
            })
    );
}
