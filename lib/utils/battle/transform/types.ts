import type { TransformEffect } from '@/lib/utils/spells/model/schema';

export interface TransformRequest {
    targetId: string;
    casterId: string;
    unitId: string;
    hpMode?: 'pool' | 'tempHp';
    effect: TransformEffect;
    spellId: string;
    spellName: string;
    castId: string;
    expiresRound: number;
    concentrationOf?: { casterId: string; castId: string };
}
