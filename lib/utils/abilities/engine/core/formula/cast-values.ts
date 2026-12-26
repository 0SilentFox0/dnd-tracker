import { formulaContext } from './flat';

import type { CastValue } from '@/lib/utils/abilities/schema/cast-value';
import { isCastValue } from '@/lib/utils/abilities/schema/cast-value-guard';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { clamp } from '@/lib/utils/common/clamp';
import { expandDice } from '@/lib/utils/common/dice';
import type { BattleParticipant } from '@/types/battle';

export const castFormulaContext = (
    caster: BattleParticipant,
    sl: number
): Record<string, number> => ({ ...formulaContext(caster), sl });

const evalCast = (formula: string, ctx: Record<string, number>): number => {
    // a scale the context does not carry reads as 0 instead of rejecting the formula
    const scales = Object.fromEntries(
        Array.from(formula.matchAll(/\bscale_\w+/g), ([name]) => [name, 0])
    );

    const n = Math.floor(
        evaluateFormula(expandDice(formula, 'average'), { ...scales, ...ctx })
    );

    return Number.isFinite(n) ? n : 0;
};

/** Deeply replaces every `{ cast }` with its value; returns the same reference when there is none */
export function freezeCastValues<T>(value: T, ctx: Record<string, number>): T {
    if (isCastValue(value)) return evalCast(value.cast, ctx) as T;

    if (Array.isArray(value)) {
        const next = value.map((v) => freezeCastValues(v, ctx));

        return next.some((v, i) => v !== value[i]) ? (next as T) : value;
    }

    if (typeof value !== 'object' || value === null) return value;

    let changed = false;

    const out: Record<string, unknown> = {};

    for (const [k, v] of Object.entries(value)) {
        const f = freezeCastValues(v, ctx);

        if (f !== v) changed = true;

        out[k] = f;
    }

    return changed ? (out as T) : value;
}

/** Reads a value that may still be `{ cast }` (talent, hand-edited data): formula from the bearer, `sl = 0` before the cast roll */
export function castValueOr(
    v: CastValue,
    bearer: BattleParticipant,
    clampTo?: readonly [number, number],
    sl = 0
): number {
    const n =
        typeof v === 'number'
            ? v
            : evalCast(v.cast, castFormulaContext(bearer, sl));

    return clampTo ? clamp(n, clampTo[0], clampTo[1]) : n;
}
