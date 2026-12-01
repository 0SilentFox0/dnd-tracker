import { ParticipantSourceType } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';

export const D20_DAMAGE_MODEL = '5e';

export const isFiveE = (p: BattleParticipant): boolean =>
    p.abilities.damageModel === D20_DAMAGE_MODEL;

export const isClassModeHero = (p: BattleParticipant): boolean =>
    p.basicInfo.sourceType === ParticipantSourceType.CHARACTER && isFiveE(p);
