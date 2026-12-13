import { HERO_TORCH_CELLS, ParticipantSourceType } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';

export const carriesTorch = (p: BattleParticipant): boolean =>
    p.basicInfo.sourceType === ParticipantSourceType.CHARACTER;

export const torchReachOf = (p: BattleParticipant): number =>
    carriesTorch(p) ? HERO_TORCH_CELLS : 0;
