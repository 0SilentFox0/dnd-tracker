import { EffectMarker } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { durationRounds } from '@/lib/utils/abilities/engine/core/duration';
import {
    findParticipant,
    updateParticipant,
    withActiveEffects,
} from '@/lib/utils/abilities/engine/core/participants';
import { restoreCharm } from '@/lib/utils/abilities/engine/effects/charm';
import { GUARD_KEY } from '@/lib/utils/abilities/engine/effects/marks';
import {
    effectSource,
    upsertTimedEffect,
} from '@/lib/utils/abilities/engine/effects/timed-effects';
import { each, immuneTo } from '@/lib/utils/abilities/registry/effects/each';
import type { EffectApplyInput, EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    isCustomConditionKey,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import {
    seg,
    type Segment,
    segmentsLine,
} from '@/lib/utils/abilities/segments';
import { helpEffect } from '@/lib/utils/battle/actions/effects';
import { grantBoundAttacks } from '@/lib/utils/battle/attack/attacks-left';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { ConditionKey } from '@/lib/utils/battle/conditions/set';
import { grantExtraActions } from '@/lib/utils/battle/participant/helpers';
import { grantRestricted } from '@/lib/utils/battle/participant/restricted-actions';
import { spellSaveDc } from '@/lib/utils/battle/spell/save-dc';
import { resetSystemState } from '@/lib/utils/battle/turn/turn-state';
import { durationRef } from '@/lib/utils/duration/format';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { slotLevel, slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

const flag = (value: unknown): string => String(!!value);

function applyConditionToTargets(
    input: EffectApplyInput<Of<'applyCondition'>>,
    key: ConditionKey
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    const roundsTotal = durationRounds(effect.duration, owner, ctx.rng);

    const source = effectSource(owner, ability);

    let ps = input.participants;

    const messages: LogLine[] = [];

    const saveDc = owner ? spellSaveDc(ctx.rules, owner) : 10;

    const timedKey = `${ability.key}#${input.effectIndex}@${input.ownerId}`;

    for (const id of input.targetIds) {
        const result = ruleSystemOf(ctx.rules).conditionSet.apply(ps, id, {
            key,
            rounds: roundsTotal,
            levels: effect.levels,
            saveEnds:
                effect.saveEnds && saveDc !== undefined
                    ? {
                          ability: effect.saveEnds.ability,
                          dc: saveDc,
                          ...(effect.saveEnds.tally && {
                              tally: effect.saveEnds.tally,
                          }),
                      }
                    : undefined,
            source,
            sourceName: ability.name,
            timedKey,
            round: ctx.round,
            rules: ctx.rules,
            rng: ctx.rng,
        });

        ps = result.participants;
        messages.push(...result.messages);

        if (!result.blocked) {
            const patch: Partial<ActiveEffect> = {
                ...(effect.escapeDc !== undefined &&
                    saveDc !== undefined && {
                        escapeDc:
                            effect.escapeDc === true ? saveDc : effect.escapeDc,
                    }),
                ...(effect.breakOnDamage && {
                    breakOnDamage: true,
                    ...(effect.breakOnDamageFrom && {
                        breakOnDamageFrom: effect.breakOnDamageFrom,
                    }),
                }),
                ...(effect.endsOn && { endsOn: effect.endsOn }),
                ...(effect.saveEnds?.tally && { saveTally: undefined }),
            };

            if (Object.keys(patch).length)
                ps = updateParticipant(ps, id, (p) =>
                    withEffectPatch(p, timedKey, patch)
                );
        }
    }

    return { participants: ps, messages };
}

function withEffectPatch(
    p: BattleParticipant,
    timedKey: string,
    patch: Partial<ActiveEffect>
): BattleParticipant {
    return withActiveEffects(p, (list) =>
        list.map((e) => (e.abilityKey === timedKey ? { ...e, ...patch } : e))
    );
}

export function applyCondition(
    input: EffectApplyInput<Of<'applyCondition'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const roundsTotal = durationRounds(
        effect.duration,
        findParticipant(input.participants, input.ownerId),
        ctx.rng
    );

    if (
        isCustomConditionKey(effect.condition) ||
        !isMechanicalConditionKey(effect.condition)
    )
        return applyConditionToTargets(input, effect.condition);

    const condition = effect.condition;

    return each(
        input,
        (p) => {
            const next = upsertTimedEffect(
                p,
                {
                    timedKey: `${ability.key}#${input.effectIndex}`,
                    source: effectSource(
                        findParticipant(input.participants, input.ownerId),
                        ability
                    ),
                    name: ability.name,
                    type: 'condition',
                    rounds: roundsTotal,
                    stackable: false,
                    effects: [
                        {
                            type: condition,
                            value:
                                condition === EffectMarker.SKIP_ACTION
                                    ? (effect.percent ?? 100)
                                    : 1,
                        },
                    ],
                    breakOnDamage: effect.breakOnDamage,
                    breakOnDamageFrom: effect.breakOnDamageFrom,
                    endsOn: effect.endsOn,
                },
                ctx.round
            );

            return condition === EffectMarker.NO_REACTION
                ? {
                      ...next,
                      actionFlags: {
                          ...next.actionFlags,
                          hasUsedReaction: true,
                      },
                  }
                : next;
        },
        (names) =>
            textRef('abilityText.log.condition', {
                ability: ability.name,
                target: names,
                condition: dynamicTextRef(
                    `abilityRegistry.options.condition.${condition}`
                ),
                rounds: durationRef(roundsTotal),
            }),
        (p) => immuneTo(input.participants, p.basicInfo.id, condition)
    );
}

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
                      grantExtraActions(bound, effect.extraActions ?? 0),
                      effect.extraActions ?? 0,
                      effect.only
                  )
                : grantExtraActions(bound, effect.extraActions ?? 0);

            const granted = effect.refreshReaction
                ? resetSystemState(extra, 'reaction', ctx.rules)
                : extra;

            return {
                ...granted,
                actionFlags: {
                    ...granted.actionFlags,
                    ...(effect.refreshAction && { hasUsedAction: false }),
                    ...(effect.refreshBonusAction && {
                        hasUsedBonusAction: false,
                    }),
                    ...(effect.refreshReaction && { hasUsedReaction: false }),
                },
            };
        },
        (names) =>
            textRef('abilityText.log.grantAction', {
                ability: ability.name,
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
                ability: ability.name,
                target: names,
            })
    );
}

export function applyRestoreSpellSlot(
    input: EffectApplyInput<Of<'restoreSpellSlot'>>
): EffectApplyResult {
    const { ability, effect } = input;

    return each(
        input,
        (p) => {
            const slots = p.spellcasting.spellSlots;

            const level = slotRestoreOrder(slots).find(
                (l) => slots[l].current < slots[l].max
            );

            if (!level) return null;

            const slot = slots[level];

            return {
                ...p,
                spellcasting: {
                    ...p.spellcasting,
                    spellSlots: {
                        ...slots,
                        [level]: {
                            ...slot,
                            current: Math.min(
                                slot.max,
                                slot.current + effect.count
                            ),
                        },
                    },
                },
            };
        },
        (names) =>
            textRef('abilityText.log.restoreSlot', {
                ability: ability.name,
                target: names,
                count: effect.count,
            })
    );
}

export function applyDrainSpellSlot(
    input: EffectApplyInput<Of<'drainSpellSlot'>>
): EffectApplyResult {
    const { effect } = input;

    let ps = input.participants;

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const p = findParticipant(ps, id);

        if (!p) continue;

        const slots = { ...p.spellcasting.spellSlots };

        const lost: string[] = [];

        for (let i = 0; i < effect.count; i++) {
            const level = Object.keys(slots)
                .filter((l) => slots[l].current > 0)
                .sort((a, b) => slotLevel(slots, b) - slotLevel(slots, a))[0];

            if (!level) break;

            slots[level] = {
                ...slots[level],
                current: slots[level].current - 1,
            };
            lost.push(level);
        }

        if (!lost.length) continue;

        ps = updateParticipant(ps, id, (t) => ({
            ...t,
            spellcasting: { ...t.spellcasting, spellSlots: slots },
        }));
        messages.push(
            ...lost.map((l) =>
                textRef('abilityText.log.drainSlot', {
                    target: p.basicInfo.name,
                    hasLevel: flag(!Number.isNaN(Number(l))),
                    level: l,
                })
            )
        );
    }

    return { participants: ps, messages };
}

export function applyCleanse(
    input: EffectApplyInput<Of<'cleanse'>>
): EffectApplyResult {
    const { ability, effect } = input;

    return each(
        input,
        (p) => {
            const { participant: cleaned, removed } = removeEffects(
                p,
                (e) =>
                    e.type === 'debuff' ||
                    (!!effect.includeBuffs && e.type === 'buff') ||
                    (!!effect.includeConditions && e.type === 'condition')
            );

            if (!removed.length) return null;

            const charm = removed.find((e) => e.charmOrigin);

            return charm
                ? restoreCharm({
                      ...cleaned,
                      battleData: {
                          ...cleaned.battleData,
                          charmReturn: charm.charmOrigin,
                      },
                  })
                : cleaned;
        },
        (names) =>
            textRef('abilityText.log.cleanse', {
                ability: ability.name,
                target: names,
                conditions: flag(effect.includeConditions),
            })
    );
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
                ability: ability.name,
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
