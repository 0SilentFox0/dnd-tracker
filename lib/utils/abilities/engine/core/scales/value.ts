import { scaleStateOf } from './state';

import type { BattleParticipant } from '@/types/battle';

export interface ScaleReading {
    value: number;
    ignored: boolean;
}

/** `own`: with timed changes but without flags, what conditions read while flags are collected */
export function scaleValue(
    p: BattleParticipant,
    id: string,
    _all?: BattleParticipant[],
    _opts?: { own?: true }
): ScaleReading {
    return { value: scaleStateOf(p, id)?.value ?? 0, ignored: false };
}

export const scaleChance = (
    _p: BattleParticipant,
    _id: string,
    _all?: BattleParticipant[]
): number => 0;
