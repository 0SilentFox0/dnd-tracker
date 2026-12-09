import { pickWeighted } from './forced';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/text-ref';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/targets';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type RandomOf = Extract<Effect, { kind: 'randomOf' }>;

export function describeRandomOf(
    e: RandomOf,
    describeEffect: (effect: RandomOf['options'][number]) => Segment[]
): Segment[] {
    const options = e.options.map(describeEffect);

    if (!e.weights)
        return [
            seg('summary.effects.randomOf', {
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
            sides: from - 1,
            items: { join: '; ', items },
        }),
    ];
}

export function applyRandomOf(
    i: EffectApplyInput<RandomOf>,
    applyEffect: (input: EffectApplyInput) => EffectApplyResult
): EffectApplyResult {
    const picked = pickWeighted(
        i.effect.options,
        i.effect.weights,
        i.ctx.rng
    );

    const option = picked.option;

    const targetIds =
        'target' in option && option.target
            ? resolveTargetIds(
                  option.target,
                  i.ownerId,
                  i.event,
                  i.participants,
                  { ...i.ctx, ability: i.ability }
              )
            : i.targetIds;

    const r = applyEffect({ ...i, effect: option, targetIds });

    const { roll, sides } = picked;

    return roll === undefined || sides === undefined
        ? r
        : {
              ...r,
              messages: [
                  textRef('abilityText.log.randomOfRoll', {
                      ability: i.ability.name,
                      roll,
                      sides,
                  }),
                  ...r.messages,
              ],
          };
}
