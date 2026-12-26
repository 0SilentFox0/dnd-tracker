import type { EffectApplyInput, EffectApplyResult } from './types';

import type { ExtraTurnEffect } from '@/lib/utils/abilities/schema';

/** Stub: grants the targets one more turn in this round */
export function applyExtraTurn(
    i: EffectApplyInput<ExtraTurnEffect>
): EffectApplyResult {
    return { participants: i.participants, messages: [] };
}
