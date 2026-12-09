import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import type { BattleParticipant } from '@/types/battle';

export const fallDamageNegated = (
    ps: BattleParticipant[],
    id: string,
    effect: { fall?: true }
): boolean => !!effect.fall && findFlags(ps, id, 'noFallDamage').length > 0;
