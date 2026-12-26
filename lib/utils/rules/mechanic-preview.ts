import type { CustomMechanic } from '@/lib/utils/rules/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { LogLine } from '@/types/text';

export interface MechanicPreview {
    fired: boolean;
    lines: LogLine[];
    outcome: { extraTurn: boolean; skipsTurn: boolean };
}

/** Shares of runs, 0..1 */
export interface MechanicOdds {
    fired: number;
    extraTurn: number;
    skipsTurn: number;
}

/** Stub: one run of the mechanic by the real engine on two made-up participants */
export function previewMechanic(
    _mechanic: CustomMechanic,
    _rules: Ruleset,
    _seed: number
): MechanicPreview {
    return {
        fired: false,
        lines: [],
        outcome: { extraTurn: false, skipsTurn: false },
    };
}

/** Stub: how often the mechanic fires over `runs` seeded runs */
export function previewOdds(
    _mechanic: CustomMechanic,
    _rules: Ruleset,
    _runs = 200
): MechanicOdds {
    return { fired: 0, extraTurn: 0, skipsTurn: 0 };
}
