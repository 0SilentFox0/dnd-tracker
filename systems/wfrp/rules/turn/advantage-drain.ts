import { hasMomentum,loseMomentum } from '../combat/momentum';

import {
    castValueOr,
    collectModifiers,
    feetBetween,
    inPlay,
    isHostile,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type { RoundStartCtx, TurnHook } from '@/lib/utils/rules/systems/types';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Drain = Extract<WfrpEffect, { kind: 'wfrpAdvantageDrain' }>;

/** `wfrpAdvantageDrain` aura: at round start every hostile fighter within range loses its Advantage (Momentum) */
export const wfrpAdvantageDrain: TurnHook<RoundStartCtx> = (ctx) => {
    let participants = ctx.participants;

    const messages: LogLine[] = [];

    for (const owner of ctx.participants.filter(inPlay)) {
        const { entries } = collectModifiers([owner], owner.basicInfo.id, {
            systemKind: 'wfrpAdvantageDrain',
        });

        const range = Math.max(
            0,
            ...entries.map((e) =>
                castValueOr((e.effect as Drain).rangeFt, owner, [5, 600])
            )
        );

        if (range === 0) continue;

        for (const foe of participants.filter(
            (p: BattleParticipant) =>
                inPlay(p) && hasMomentum(p) && isHostile(ctx.map, owner, p)
        )) {
            const feet = feetBetween(owner, foe, ctx.map, ctx.rules);

            if (feet === null || feet > range) continue;

            participants = replaceParticipant(participants, loseMomentum(foe));

            messages.push(
                textRef('battleWfrp.log.advantageDrained', {
                    name: foe.basicInfo.name,
                    source: owner.basicInfo.name,
                })
            );
        }
    }

    return { participants, messages };
};
