import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

/** Current Fate: the spent-down value, else the characteristic (an unspent pool is not stored) */
export const fateLeftOf = (p: BattleParticipant): number =>
    wfrpState(p).fate ?? participantChars(p).fate;

export const fateSpendsOn = (rules?: object | null): boolean =>
    editionOf(rules).fortunePools === 'split';
