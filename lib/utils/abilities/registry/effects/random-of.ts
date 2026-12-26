import type { FieldMeta } from '../fields';
import { pickWeighted } from './forced';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/run/targets';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type RandomOf = Extract<Effect, { kind: 'randomOf' }>;

export const RANDOM_OF_FIELDS: readonly FieldMeta[] = [
    { name: 'options', input: 'effects' },
    { name: 'weights', input: 'numberList', optional: true },
    { name: 'perTarget', input: 'toggle', optional: true },
];

export function describeRandomOf(
    e: RandomOf,
    describeEffect: (effect: RandomOf['options'][number]) => Segment[]
): Segment[] {
    const options = e.options.map(describeEffect);

    const each = e.perTarget ? 'yes' : 'no';

    if (!e.weights)
        return [
            seg('summary.effects.randomOf', {
                each,
                options: {
                    join: ' / ',
                    items: options.flat(),
                },
            }),
        ];

    let from = 1;

    const weights = e.weights;

    const items = options.map((segments, idx) => {
        const to = from + weights[idx] - 1;

        const range = from === to ? `${from}` : `${from}–${to}`;

        from = to + 1;

        return seg('summary.effects.randomOfItem', {
            range,
            effect: { join: ', ', items: segments },
        });
    });

    return [
        seg('summary.effects.randomOfWeighted', {
            each,
            sides: from - 1,
            items: { join: '; ', items },
        }),
    ];
}

function applyPicked(
    i: EffectApplyInput<RandomOf>,
    targetIds: string[],
    applyEffect: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    const picked = pickWeighted(
        i.effect.options,
        i.effect.weights,
        i.ctx.rng
    );

    const option = picked.option;

    const ids =
        'target' in option && option.target
            ? resolveTargetIds(
                  option.target,
                  i.ownerId,
                  i.event,
                  i.participants,
                  { ...i.ctx, ability: i.ability }
              )
            : targetIds;

    const r = applyEffect({ ...i, effect: option, targetIds: ids });

    const { roll, sides } = picked;

    return roll === undefined || sides === undefined
        ? r
        : {
              ...r,
              messages: [
                  textRef('abilityText.log.randomOfRoll', {
                      ability: abilityLabel(i.ability),
                      roll,
                      sides,
                  }),
                  ...r.messages,
              ],
          };
}

export function applyRandomOf(
    i: EffectApplyInput<RandomOf>,
    applyEffect: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    if (!i.effect.perTarget) return applyPicked(i, i.targetIds, applyEffect);

    const merged: EffectApplyResult = {
        participants: i.participants,
        messages: [],
    };

    for (const id of i.targetIds) {
        const r = applyPicked(
            { ...i, participants: merged.participants },
            [id],
            applyEffect
        );

        merged.participants = r.participants;
        merged.messages.push(...r.messages);

        if (r.actionModifiers)
            merged.actionModifiers = [
                ...(merged.actionModifiers ?? []),
                ...r.actionModifiers,
            ];

        if (r.downed) merged.downed = [...(merged.downed ?? []), ...r.downed];

        if (r.summons)
            merged.summons = [...(merged.summons ?? []), ...r.summons];

        if (r.events) merged.events = [...(merged.events ?? []), ...r.events];
    }

    return merged;
}
