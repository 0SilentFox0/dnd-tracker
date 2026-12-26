import { TARGETING_BOUNDS } from '@/lib/constants/spells/spells';
import { castValueOr } from '@/lib/utils/abilities/engine/core/formula/cast-values';
import { formulaContext } from '@/lib/utils/abilities/engine/core/formula/flat';
import { isCastValue } from '@/lib/utils/abilities/schema/cast-value-guard';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { clamp } from '@/lib/utils/common/clamp';
import { expandDice } from '@/lib/utils/common/dice';
import type {
    CastTargeting,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

type Stored = number | { formula: string } | { cast: string };
type Bounds = readonly [number, number];
type Caster = BattleParticipant | null | undefined;

/** Formulas use the dice average so the client aim and the server check agree; without a caster the lower bound applies */
export function targetingNumber(
    v: Stored,
    caster: Caster,
    bounds: Bounds
): number {
    if (typeof v === 'number') return v;

    if (!caster) return bounds[0];

    if (isCastValue(v)) return castValueOr(v, caster, bounds);

    const raw = Math.floor(
        evaluateFormula(
            expandDice(v.formula, 'average'),
            formulaContext(caster, undefined, v.formula)
        )
    );

    return Number.isFinite(raw) ? clamp(raw, bounds[0], bounds[1]) : bounds[0];
}

const opt = (v: Stored | undefined, caster: Caster, bounds: Bounds) =>
    v === undefined ? undefined : targetingNumber(v, caster, bounds);

export function resolveTargeting(
    t: SpellTargeting,
    caster: Caster
): CastTargeting {
    const range = (v: Stored | undefined) =>
        opt(v, caster, TARGETING_BOUNDS.range);

    const withRange = <T extends { range?: Stored }>(x: T) =>
        ({
            ...x,
            range: range(x.range),
        }) as Omit<T, 'range'> & { range: number | undefined };

    switch (t.kind) {
        case 'ally':
        case 'enemy':
        case 'allyDead':
            return stripUndefined(withRange(t)) as CastTargeting;
        case 'area':
            return stripUndefined({
                ...withRange(t),
                maxTargets: targetingNumber(
                    t.maxTargets,
                    caster,
                    TARGETING_BOUNDS.maxTargets
                ),
            }) as CastTargeting;
        case 'template':
            return stripUndefined({
                ...withRange(t),
                size: targetingNumber(t.size, caster, TARGETING_BOUNDS.size),
                maxTargets: targetingNumber(
                    t.maxTargets,
                    caster,
                    TARGETING_BOUNDS.maxTargets
                ),
                zone: t.zone && {
                    ...t.zone,
                    rounds: opt(
                        t.zone.rounds,
                        caster,
                        TARGETING_BOUNDS.zoneRounds
                    ),
                },
            }) as CastTargeting;
        default:
            return t;
    }
}

function stripUndefined<T extends object>(o: T): T {
    return Object.fromEntries(
        Object.entries(o).filter(([, v]) => v !== undefined)
    ) as T;
}
