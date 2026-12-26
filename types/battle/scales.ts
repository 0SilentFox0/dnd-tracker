import type {
    CheckQueueState,
    LastCheck,
    SettledCheck,
} from '@/types/battle/checks';

export interface ScaleState {
    value: number;
    min: number;
    max: number;
}

export interface ScaleBattleState extends CheckQueueState {
    scales?: Record<string, ScaleState>;
    settledChecks?: SettledCheck[];
    /** Written on the roller; the next such roll overwrites it, nothing else clears it */
    lastCheck?: LastCheck;
}
