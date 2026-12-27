import type { Of } from './conditions';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { GUARD_KEY } from '@/lib/utils/abilities/engine/effects/marks';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { each } from '@/lib/utils/abilities/registry/effects/each';
import {
    hasCleanseFilter,
    matchesCleanse,
    reduceExhaustion,
} from '@/lib/utils/abilities/registry/effects/state/cleanse-filter';
import { failedCureSaves } from '@/lib/utils/abilities/registry/effects/state/cure-save';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import {
    seg,
    type Segment,
    segmentsLine,
} from '@/lib/utils/abilities/segments';
import { helpEffect } from '@/lib/utils/battle/actions/effects';
import { grantBoundAttacks } from '@/lib/utils/battle/attack/attacks-left';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { economyOf } from '@/lib/utils/battle/economy/access';
import type { SpendKind } from '@/lib/utils/battle/economy/types';
import { grantExtraActions } from '@/lib/utils/battle/participant/helpers';
import { grantRestricted } from '@/lib/utils/battle/participant/restricted-actions';
import { resetSystemState } from '@/lib/utils/battle/turn/turn-state';
import { durationRef } from '@/lib/utils/duration/format';
import type { ActiveEffect } from '@/types/battle';
import type { LogLine } from '@/types/text';

const flag = (value: unknown): string => String(!!value);

export function applyGrantAction(
    input: EffectApplyInput<Of<'grantAction'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    return each(
        input,
        (p) => {
            if (p.battleData.forcedAction) return null;

            if (
                effect.itemAttacks &&
                !ability.source.id &&
                !effect.extraActions &&
                !effect.refreshAction &&
                !effect.refreshBonusAction &&
                !effect.refreshReaction
            )
                return null;

            const bound =
                effect.itemAttacks && ability.source.id
                    ? grantBoundAttacks(
                          p,
                          ability.source.id,
                          effect.itemAttacks
                      )
                    : p;

            const extra = effect.only
                ? grantRestricted(
                      grantExtraActions(
                          bound,
                          effect.extraActions ?? 0,
                          ctx.rules
                      ),
                      effect.extraActions ?? 0,
                      effect.only
                  )
                : grantExtraActions(bound, effect.extraActions ?? 0, ctx.rules);

            const granted = effect.refreshReaction
                ? resetSystemState(extra, 'reaction', ctx.rules)
                : extra;

            const refreshed: SpendKind[] = [];

            if (effect.refreshAction) refreshed.push('main');

            if (effect.refreshBonusAction) refreshed.push('minor');

            if (effect.refreshReaction) refreshed.push('reaction');

            return economyOf(ctx.rules).restore(granted, refreshed);
        },
        (names) =>
            textRef('abilityText.log.grantAction', {
                ability: abilityLabel(ability),
                target: names,
                text: segmentsLine(describeGrantAction(effect)),
            })
    );
}

export function applyHelp(
    input: EffectApplyInput<Of<'help'>>
): EffectApplyResult {
    const { ability, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    return each(
        input,
        (p) =>
            upsertTimedEffect(
                p,
                {
                    ...helpEffect(input.ownerId),
                    source: effectSource(owner, ability),
                },
                ctx.round
            ),
        (names) =>
            textRef('abilityText.log.help', {
                ability: abilityLabel(ability),
                target: names,
            })
    );
}

export function applyCleanse(
    input: EffectApplyInput<Of<'cleanse'>>
): EffectApplyResult {
    const { ability, effect } = input;

    const filtered = hasCleanseFilter(effect);

    const notes: LogLine[] = [];

    const targeted = (e: ActiveEffect) =>
        filtered
            ? matchesCleanse(e, effect)
            : e.type === 'debuff' ||
              (!!effect.includeBuffs && e.type === 'buff') ||
              (!!effect.includeConditions && e.type === 'condition');

    const result = each(
        input,
        (p) => {
            const gate = failedCureSaves(p, input, targeted);

            notes.push(...gate.messages);

            const { participant: stripped, removed } = removeEffects(
                p,
                (e) => targeted(e) && !gate.kept.has(e.id)
            );

            const cleaned = effect.exhaustion
                ? reduceExhaustion(stripped)
                : stripped;

            return !removed.length && cleaned === stripped ? null : cleaned;
        },
        (names) =>
            textRef(
                filtered
                    ? 'abilityText.log.cleanseFiltered'
                    : 'abilityText.log.cleanse',
                {
                    ability: abilityLabel(ability),
                    target: names,
                    conditions: flag(effect.includeConditions),
                }
            )
    );

    return notes.length
        ? { ...result, messages: [...result.messages, ...notes] }
        : result;
}

export function describeGrantAction(e: Of<'grantAction'>): Segment[] {
    const parts = [
        e.extraActions
            ? e.only
                ? seg('summary.effects.grantExtraOnly', {
                      n: e.extraActions,
                      list: {
                          join: ', ',
                          items: e.only.map((k) =>
                              seg(`options.restrictedAction.${k}`)
                          ),
                      },
                  })
                : seg('summary.effects.grantExtra', { n: e.extraActions })
            : null,
        e.itemAttacks
            ? seg('summary.effects.grantItemAttacks', { n: e.itemAttacks })
            : null,
        e.refreshAction ? seg('summary.effects.grantRefreshAction') : null,
        e.refreshBonusAction
            ? seg('summary.effects.grantRefreshBonusAction')
            : null,
        e.refreshReaction ? seg('summary.effects.grantRefreshReaction') : null,
    ].filter((x): x is Segment => !!x);

    return [
        seg('summary.effects.grantAction', {
            parts: { join: ', ', items: parts },
        }),
    ];
}

export function applyGuard(
    input: EffectApplyInput<Of<'guard'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    return each(
        input,
        (p) =>
            upsertTimedEffect(
                p,
                {
                    timedKey: GUARD_KEY,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type: 'buff',
                    rounds: roundsTotal,
                    stackable: false,
                    effects: [{ type: 'guard', value: effect.percent }],
                },
                ctx.round
            ),
        (names) =>
            textRef('abilityText.log.guard', {
                ability: abilityLabel(ability),
                target: names,
                percent: effect.percent,
                rounds: durationRef(roundsTotal),
            }),
        (p) =>
            p.basicInfo.id === input.ownerId ||
            p.basicInfo.side !== owner?.basicInfo.side
    );
}

export { applyMark, applyRemoveMark } from './marks';
