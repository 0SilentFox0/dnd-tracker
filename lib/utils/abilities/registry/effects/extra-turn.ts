import { each } from './each';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/text-ref';
import { inPlay } from '@/lib/utils/abilities/engine/core/participants';
import type { ExtraTurnEffect } from '@/lib/utils/abilities/schema';

/** Grants the targets one more turn in this round, at most one per round */
export function applyExtraTurn(
    i: EffectApplyInput<ExtraTurnEffect>
): EffectApplyResult {
    return each(
        i as unknown as EffectApplyInput,
        (p) =>
            !inPlay(p) ||
            p.actionFlags.hasExtraTurn ||
            p.battleData.extraTurnActive ||
            p.battleData.airborne ||
            p.battleData.extraTurnRound === i.ctx.round
                ? null
                : {
                      ...p,
                      actionFlags: { ...p.actionFlags, hasExtraTurn: true },
                  },
        (target) =>
            textRef('abilityText.log.extraTurn', {
                ability: i.ability.name,
                target,
            })
    );
}
