import type { SystemData } from '@/lib/utils/rules/systems/slot';

export interface SheetPercentileRollResult {
    label: string;
    rawRoll: number;
    roll: number;
    reversed: boolean;
    target: number;
    sl: number;
    outcome: 'critical' | 'success' | 'failure' | 'fumble';
    auto: 'success' | 'failure' | null;
    difficulty: string;
    mode: 'normal' | 'advantage' | 'disadvantage';
    situations?: string[];
    unitsUsed?: true;
    power?: 'ignoreNegatives' | 'autoPass';
    fortune?: { kind: string; firstRoll?: number; spent: number };
}

export interface WfrpSheetExtra {
    fortune?: 'advantage' | 'reroll' | 'notFail';
    rerolls?: number;
    critical?: boolean;
    situations?: string[];
    /** Ability key of the once-per-session power to spend */
    power?: string;
}

export const isSheetPercentileRoll = (
    data: SystemData
): data is SystemData & SheetPercentileRollResult =>
    typeof data.label === 'string' &&
    typeof data.roll === 'number' &&
    typeof data.rawRoll === 'number' &&
    typeof data.target === 'number' &&
    typeof data.sl === 'number' &&
    typeof data.outcome === 'string';
