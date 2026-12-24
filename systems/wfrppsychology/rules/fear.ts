import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';

import type { BattleParticipant } from '@/types/battle';
import { wfrpState } from '@/systems/wfrp/rules/public';

export const isAfraid = (p: BattleParticipant): boolean =>
    !isFrenzied(p) && Object.keys(wfrpState(p).fear ?? {}).length > 0;

export const isAfraidOf = (p: BattleParticipant, sourceId: string): boolean =>
    !isFrenzied(p) && wfrpState(p).fear?.[sourceId] !== undefined;
