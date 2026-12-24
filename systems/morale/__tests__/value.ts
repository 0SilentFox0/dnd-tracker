import { moraleOf } from '@/systems/morale/rules/participant-ext';
import type { BattleParticipant } from '@/types/battle';

export function moraleIn(p: BattleParticipant): number;
export function moraleIn(p: BattleParticipant | undefined): number | undefined;
export function moraleIn(p: BattleParticipant | undefined) {
    return p && moraleOf(p);
}
