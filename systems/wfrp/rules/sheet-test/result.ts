import type { DifficultyKey } from '../percentile/difficulty';
import type { resolvePercentileTest } from '../percentile/resolve';
import {
    type SessionPowerOffer,
    sessionUsedRecord,
} from '../percentile/session-power';
import type { SpendsLeft } from './spend';
import type { SheetPercentileRollResult } from './types';

import type { SheetTestResult } from '@/lib/utils/rules/systems/types';
import type { FortuneUse } from '@/systems/wfrp/rules/percentile/fortune/fortune';

interface SheetRoll {
    label: string;
    difficulty: DifficultyKey;
    result: ReturnType<typeof resolvePercentileTest>;
    /** SL after the units rule, when it applies */
    sl: number;
    situations?: string[];
    power?: SessionPowerOffer;
    fortune?: FortuneUse;
    left: SpendsLeft;
}

function resourcesAfterOf({ power, fortune, left }: SheetRoll) {
    const spent: Record<string, number | Record<string, number>> = {
        ...(fortune &&
            (fortune.kind === 'notFail'
                ? { fate: left.fate - 1 }
                : { fortune: left.fortune - fortune.spent })),
        ...(power && { sessionUsed: sessionUsedRecord([power.key]) }),
    };

    return Object.keys(spent).length ? spent : undefined;
}

export function sheetResult(roll: SheetRoll): SheetTestResult {
    const {
        label,
        difficulty,
        result: r,
        sl,
        situations,
        power,
        fortune,
    } = roll;

    const rolled = {
        label,
        rawRoll: r.rawRoll,
        roll: r.roll,
        reversed: r.reversed,
        target: r.target,
        sl,
        outcome: r.outcome,
        auto: r.auto,
        difficulty,
        mode: r.mode,
    };

    const unitsUsed = sl !== r.sl && { unitsUsed: true as const };

    const declared = situations?.length && { situations };

    const powered = power && { power: power.power };

    const data: SheetPercentileRollResult = {
        ...rolled,
        ...unitsUsed,
        ...declared,
        ...powered,
        ...(fortune && {
            fortune: {
                kind: fortune.kind === 'sl' ? 'advantage' : fortune.kind,
                ...(fortune.firstRoll !== undefined && {
                    firstRoll: fortune.firstRoll,
                }),
                spent: fortune.spent,
            },
        }),
    };

    const resourcesAfter = resourcesAfterOf(roll);

    return {
        kind: 'system',
        data: { ...data },
        logData: { ...rolled, ...declared, ...unitsUsed, ...powered },
        ...(resourcesAfter && { resourcesAfter }),
    };
}
