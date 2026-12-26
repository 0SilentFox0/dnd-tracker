import type { CastTargeting, SpellMagicKind } from '@/lib/utils/battle/kit';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import {
    BLESSING_OVERCAST,
    type BlessingDimension,
    type FortuneInput,
} from '@/systems/wfrp/rules/public';
import { OVERCAST_SL_STEP } from '@/systems/wfrpmagic/rules/constants';
import { type ReachedSpell, reachOf } from '@/systems/wfrpmagic/rules/overcast/spell-reach';

export interface PrayerOvercast {
    steps: number;
    /** Blessing: the bonus per dimension; Miracle: only `steps` (each step is another initial value) */
    bonus: Partial<Record<BlessingDimension, number>>;
}

export const prayerSteps = (sl: number): number =>
    Math.max(0, Math.floor(sl / OVERCAST_SL_STEP));

/** `pick` defaults to the first dimension (range) until the UI offers a choice */
export function prayerOvercast(
    kind: SpellMagicKind | undefined,
    steps: number,
    pick: BlessingDimension = BLESSING_OVERCAST[0].dimension
): PrayerOvercast {
    if (kind !== 'blessing' || steps <= 0) return { steps, bonus: {} };

    const row = BLESSING_OVERCAST.find((r) => r.dimension === pick);

    return { steps, bonus: row ? { [pick]: steps * row.per } : {} };
}

type PrayerSteps = Partial<Record<BlessingDimension, number>>;

const BLESSING_RANGE_FT_PER_STEP = 18;

const BLESSING_ROUNDS_PER_STEP = 6;

/** Extension a declared per-dimension step count would grant; `self` spells have no range or targets to widen */
export function prayerDeclared(
    kind: SpellMagicKind | undefined,
    prayer: PrayerSteps,
    targeting: CastTargeting | undefined
): CastExtension | undefined {
    if (kind !== 'blessing' && kind !== 'miracle') return undefined;

    const n = (d: BlessingDimension) => prayer[d] ?? 0;

    const self = targeting?.kind === 'self';

    const hasRange =
        !!targeting && 'range' in targeting && targeting.range !== undefined;

    const base =
        targeting && 'maxTargets' in targeting
            ? Number(targeting.maxTargets)
            : 1;

    const blessing = kind === 'blessing';

    const out: CastExtension = {
        ...(n('rangeYards') > 0 &&
            !self &&
            (blessing
                ? { rangeAddFt: BLESSING_RANGE_FT_PER_STEP * n('rangeYards') }
                : hasRange && { rangeMul: 1 + n('rangeYards') })),
        ...(n('targets') > 0 &&
            !self && {
                extraTargets: blessing ? n('targets') : n('targets') * base,
            }),
        ...(n('durationRounds') > 0 &&
            (blessing
                ? {
                      durationAddRounds:
                          BLESSING_ROUNDS_PER_STEP * n('durationRounds'),
                  }
                : { durationMul: 1 + n('durationRounds') })),
    };

    return Object.keys(out).length > 0 ? out : undefined;
}

/** Dimensions worth offering: the ones that change this prayer */
export function prayerDirections(
    kind: SpellMagicKind,
    spell: ReachedSpell
): BlessingDimension[] {
    const { targets, ranged, stretches, lasts } = reachOf(spell);

    const open: Record<BlessingDimension, boolean> = {
        targets,
        rangeYards: kind === 'blessing' ? ranged : stretches,
        durationRounds: lasts,
    };

    return BLESSING_OVERCAST.map((r) => r.dimension).filter((d) => open[d]);
}

const PRIORITY: readonly BlessingDimension[] = [
    'targets',
    'rangeYards',
    'durationRounds',
];

/** What the roll paid for: `steps` fund targets first, then range, then duration; a request without `prayer` puts them all in one dimension */
export function prayerExtension(
    kind: SpellMagicKind | undefined,
    steps: number,
    input: FortuneInput | undefined,
    targeting: CastTargeting | undefined
): CastExtension | undefined {
    if (steps <= 0) return undefined;

    const declared: PrayerSteps = input?.prayer ?? {
        [input?.blessing ?? 'rangeYards']: steps,
    };

    let left = steps;

    const funded: PrayerSteps = {};

    for (const d of PRIORITY) {
        const take = Math.min(declared[d] ?? 0, left);

        if (take > 0) funded[d] = take;

        left -= take;
    }

    return prayerDeclared(kind, funded, targeting);
}
