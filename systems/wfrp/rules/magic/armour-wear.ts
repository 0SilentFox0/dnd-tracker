import { LOCATIONS } from '../combat/constants';
import { apAt, nonMetalApAt, participantStats, withArmourWear } from '../combat/participant';

import { dynamicTextRef, replaceParticipant, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

export type WfrpArmourWearEffect = Extract<WfrpEffect, { kind: 'wfrpArmourWear' }>;

/** Wears one random location that still carries matching armour; nothing happens when there is none */
export function applyWfrpArmourWear(
    ps: BattleParticipant[],
    effect: WfrpArmourWearEffect,
    ctx: { targetIds: readonly string[]; rng?: Rng }
): SystemConditionResult {
    const rng = ctx.rng ?? Math.random;

    const messages: SystemConditionResult['messages'] = [];

    let participants = ps;

    for (const id of new Set(ctx.targetIds)) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (!target) continue;

        const stats = participantStats(target);

        const worn = LOCATIONS.filter(
            (l) => (effect.material === 'soft' ? nonMetalApAt(stats, l) : apAt(stats, l)) > 0
        );

        const name = target.basicInfo.name;

        if (worn.length === 0) {
            messages.push(textRef('battleWfrp.log.armourWearNone', { target: name }));

            continue;
        }

        const location = worn[Math.floor(rng() * worn.length)] ?? 'body';

        participants = replaceParticipant(
            participants,
            withArmourWear(target, location, effect.amount)
        );

        messages.push(
            textRef('battleWfrp.log.armourWear', {
                target: name,
                location: dynamicTextRef(`battleWfrp.ui.fortune.locations.${location}`),
                amount: effect.amount,
            })
        );
    }

    return { participants, messages };
}
