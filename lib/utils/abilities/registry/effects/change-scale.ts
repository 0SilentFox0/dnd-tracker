import { immuneTo } from './each';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import {
    findParticipant,
    participantNames,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { eventDamage } from '@/lib/utils/abilities/engine/core/run/events';
import {
    scaleStateOf,
    withScale,
} from '@/lib/utils/abilities/engine/core/scales/state';
import {
    amountSegment,
    scaleSegment,
} from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { mechanicVeil } from '@/lib/utils/battle/log/mechanic-lines';
import { crossedThresholds } from '@/lib/utils/rules/scales/conflicts';
import { scaleLabel, scaleVeil } from '@/lib/utils/rules/scales/label';

type ChangeScale = Extract<Effect, { kind: 'changeScale' }>;

export function applyChangeScale(
    i: EffectApplyInput<ChangeScale>
): EffectApplyResult {
    const { effect, ctx } = i;

    const scale = ctx.rules.scales.list.find((s) => s.id === effect.scale);

    const owner = findParticipant(i.participants, i.ownerId);

    let ps = i.participants;

    const messages: EffectApplyResult['messages'] = [];

    const blocked: string[] = [];

    for (const id of i.targetIds) {
        const target = findParticipant(ps, id);

        const state = target && scaleStateOf(target, effect.scale);

        if (!owner || !target || !state) continue;

        const amount = resolveAmount(effect.amount, {
            owner,
            target,
            eventDamage: eventDamage(i.event),
            rng: ctx.rng,
            participants: ps,
            rules: ctx.rules,
        });

        const wanted =
            effect.op === 'set'
                ? amount
                : state.value + (effect.op === 'add' ? amount : -amount);

        if (wanted < state.value && scale?.fear && immuneTo(ps, id, 'fear')) {
            blocked.push(id);
            continue;
        }

        const next = withScale(target, effect.scale, wanted);

        if (next === target) continue;

        ps = updateParticipant(ps, id, () => next);

        const to = scaleStateOf(next, effect.scale)?.value ?? 0;

        const veil = scaleVeil(ctx.rules, effect.scale);

        const name = target.basicInfo.name;

        // an enemy's "allies" scale is closed to the party even where the changed one is not
        const byVeil = mechanicVeil(ctx.rules, i.ability);

        messages.push(
            textRef('abilityText.log.changeScaleBy', {
                ability: abilityLabel(i.ability),
                target: name,
                scale: scale ? scaleLabel(scale) : effect.scale,
                from: state.value,
                to,
                veil,
                byVeil:
                    byVeil === 'allies' &&
                    owner.basicInfo.side === ParticipantSide.ENEMY
                        ? 'dm'
                        : byVeil,
            })
        );

        if (!scale) continue;

        const crossed = crossedThresholds(scale, state.value, to);

        for (const [key, list] of [
            ['thresholdOff', crossed.off],
            ['thresholdOn', crossed.on],
        ] as const)
            for (const threshold of list)
                messages.push(
                    textRef(`abilityText.log.${key}`, {
                        target: name,
                        threshold: threshold.name,
                        veil,
                    })
                );
    }

    if (blocked.length)
        messages.push(
            textRef('abilityText.log.immune', {
                ability: abilityLabel(i.ability),
                target: participantNames(ps, blocked),
            })
        );

    return { participants: ps, messages };
}

export const describeChangeScale = (e: ChangeScale): Segment[] => [
    seg('summary.effects.changeScale', {
        scale: scaleSegment(e.scale),
        op: e.op,
        amount:
            typeof e.amount === 'number'
                ? seg('summary.amount.value', { value: e.amount })
                : amountSegment(e.amount),
    }),
];
