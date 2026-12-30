import { runBranch } from './branch';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import {
    findParticipant,
    inPlay,
    isObject,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { pushSettled } from '@/lib/utils/abilities/engine/core/scales/settled';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { CheckEffect, Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { checkDegree } from '@/lib/utils/battle/checks/degree';
import { MAX_PENDING_CHECKS } from '@/lib/utils/battle/checks/queue';
import { isPass } from '@/lib/utils/battle/common/degree';
import { parseDice, rollDiceList } from '@/lib/utils/common/dice';
import { scaleVeil, strictestVeil } from '@/lib/utils/rules/scales/label';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle/checks';

type Apply = (input: EffectApplyInput) => EffectApplyResult;

// random, not the key and a counter: a key has no length limit, a counter gives an answered id again;
// not `ctx.rng` (a check must not shift the dice), not `randomUUID` (absent over plain http)
export const newCheckId = () =>
    Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
        n.toString(36)
    ).join('');

/** The numbers may come from other scales than the labelled one: the strictest of all of them holds */
export function veilOf(
    rules: AbilityRunContext['rules'],
    {
        scale,
        bonus,
        atLeast,
    }: { scale?: string; bonus?: unknown; atLeast?: unknown }
): Pick<PendingCheck, 'veil'> {
    const ids = [bonus, atLeast].flatMap((value) =>
        typeof value === 'object' && value !== null && 'formula' in value
            ? Array.from(String(value.formula).matchAll(/\bscale_([a-z0-9_]+)/g), (m) =>
                  m[1].replace(/_chance$/, '')
              )
            : []
    );

    const veil = strictestVeil(rules, scale ? [scale, ...ids] : ids);

    return veil ? { veil } : {};
}

function newCheck(
    i: EffectApplyInput<CheckEffect>,
    roller: BattleParticipant,
    owner: BattleParticipant
): PendingCheck {
    const { ability, effect, ctx } = i;

    const mayVanish = ability.source.type === 'effect' || !!ability.grantedBy;

    return {
        id: newCheckId(),
        ownerId: i.ownerId,
        abilityKey: ability.key,
        ...(mayVanish && { fallback: ability }),
        effectIndex: i.effectIndex,
        ...(effect.scale && { scale: effect.scale }),
        ...veilOf(ctx.rules, effect),
        event: i.event,
        round: ctx.round,
        depth: ctx.depth ?? 0,
        dice: effect.dice,
        bonus:
            resolveFlat(effect.bonus ?? 0, roller, i.participants) +
            (parseDice(effect.dice)?.flat ?? 0),
        atLeast: resolveFlat(effect.atLeast, owner, i.participants),
    };
}

/** Writes the line of the roll and runs the branch it chose */
export function settleCheck(
    i: EffectApplyInput<CheckEffect>,
    check: PendingCheck,
    roll: { rollerId: string; rolls: readonly number[]; auto: boolean },
    apply: Apply
): EffectApplyResult {
    const sum = roll.rolls.reduce((a, b) => a + b, 0);

    const total = sum + check.bonus;

    const degree = checkDegree(i.ctx.rules, check, roll.rolls);

    const passed =
        degree === undefined ? total >= check.atLeast : isPass(degree);

    i.ctx.onCheck?.(degree ?? (passed ? 2 : 1));

    const critical =
        degree === 3
            ? i.effect.criticalSuccess
            : degree === 0
              ? i.effect.criticalFailure
              : undefined;

    const branch = critical?.length
        ? critical
        : passed
          ? i.effect.success
          : (i.effect.failure ?? []);

    const minus = check.bonus < 0;

    const key = `${passed ? 'checkSuccess' : 'checkFail'}${minus ? 'Minus' : ''}` as const;

    const { scale } = check;

    const veil = check.veil ?? (scale && scaleVeil(i.ctx.rules, scale));

    const settled = scale
        ? updateParticipant(i.participants, roll.rollerId, (p) =>
              pushSettled(p, {
                  scale,
                  // a failure nothing hangs on is not one
                  result:
                      passed ||
                      !(
                          i.effect.failure?.length ||
                          (degree !== undefined &&
                              i.effect.criticalFailure?.length)
                      )
                          ? 'success'
                          : 'fail',
              })
          )
        : i.participants;

    const result: EffectApplyResult = {
        participants: settled,
        messages: [
            textRef(`abilityText.log.${key}`, {
                ability: abilityLabel(i.ability),
                name:
                    findParticipant(i.participants, roll.rollerId)?.basicInfo
                        .name ?? roll.rollerId,
                roll: sum,
                ...(minus
                    ? { penalty: -check.bonus }
                    : { bonus: check.bonus }),
                total,
                atLeast: check.atLeast,
                auto: roll.auto ? 'yes' : '',
                degree: degree ?? '',
                ...(veil && { veil }),
            }),
        ],
    };

    runBranch(
        i,
        branch,
        [roll.rollerId],
        result,
        apply
    );

    const { events, ...rest } = result;

    return events ? { ...rest, checkEvents: events } : rest;
}

export function applyCheck(
    i: EffectApplyInput<CheckEffect>,
    apply: Apply
): EffectApplyResult {
    const result: EffectApplyResult = {
        participants: i.participants,
        messages: [],
    };

    if (i.ctx.inCheckBranch) return result;

    for (const rollerId of i.targetIds) {
        const roller = findParticipant(result.participants, rollerId);

        const owner = findParticipant(result.participants, i.ownerId);

        if (!owner || !roller || !inPlay(roller) || isObject(roller)) continue;

        const input = { ...i, participants: result.participants };

        const check = newCheck(input, roller, owner);

        const auto = i.ability.rolls === 'auto';

        const rolls = auto
            ? rollDiceList(check.dice, i.ctx.rng)
            : i.ctx.rollCheck?.(check);

        if (rolls) {
            merge(
                result,
                settleCheck(input, check, { rollerId, rolls, auto }, apply)
            );
            continue;
        }

        const queue = roller.battleData.pendingChecks ?? [];

        if (queue.length >= MAX_PENDING_CHECKS) {
            result.messages.push(
                textRef('abilityText.log.checkQueueFull', {
                    ability: abilityLabel(i.ability),
                    name: roller.basicInfo.name,
                })
            );
            continue;
        }

        result.participants = updateParticipant(
            result.participants,
            rollerId,
            (p) => ({
                ...p,
                battleData: {
                    ...p.battleData,
                    pendingChecks: [...queue, check],
                },
            })
        );
    }

    return result;
}

function merge(into: EffectApplyResult, from: EffectApplyResult): void {
    into.participants = from.participants;
    into.messages.push(...from.messages);

    for (const key of [
        'actionModifiers',
        'downed',
        'summons',
        'checkEvents',
    ] as const) {
        if (from[key])
            Object.assign(into, {
                [key]: [...(into[key] ?? []), ...from[key]],
            });
    }
}

export function describeCheck(
    e: CheckEffect,
    describe: (effect: Effect) => Segment[]
): Segment[] {
    const branch = (list: readonly Effect[]) => ({
        join: ', ',
        items: list.flatMap(describe),
    });

    return [
        seg('summary.effects.check', {
            dice: e.dice,
            hasBonus: e.bonus === undefined ? 'no' : 'yes',
            bonus: amountSegment(e.bonus ?? 0),
            atLeast: amountSegment(e.atLeast),
            hasSuccess: e.success.length ? 'yes' : 'no',
            success: branch(e.success),
            hasFailure: e.failure?.length ? 'yes' : 'no',
            failure: branch(e.failure ?? []),
        }),
        ...(e.criticalSuccess?.length
            ? [
                  seg('summary.effects.checkCriticalSuccess', {
                      effects: branch(e.criticalSuccess),
                  }),
              ]
            : []),
        ...(e.criticalFailure?.length
            ? [
                  seg('summary.effects.checkCriticalFailure', {
                      effects: branch(e.criticalFailure),
                  }),
              ]
            : []),
    ];
}
