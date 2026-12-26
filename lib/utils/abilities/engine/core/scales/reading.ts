import { scaleStateOf } from './state';

import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { liveActiveEffects } from '@/lib/utils/abilities/engine/effects/zone-effects';
import type { FlagEffect } from '@/lib/utils/abilities/schema';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';

export interface ScaleReading {
    value: number;
    ignored: boolean;
}

interface ScaleModifiers {
    flags: (ps: BattleParticipant[], id: string) => FlagEffect[];
    /** What thresholds of other scales add to this one */
    thresholds: (ps: BattleParticipant[], id: string, scale: string) => number;
}

// The collector evaluates conditions, and conditions read scales: it plugs itself in to keep the imports acyclic
let modifiers: ScaleModifiers | undefined;

export const installScaleModifiers = (m: ScaleModifiers): void => {
    modifiers = m;
};

const flagsFor = (
    p: BattleParticipant,
    id: string,
    ps: BattleParticipant[]
) =>
    (modifiers?.flags(ps, p.basicInfo.id) ?? []).filter(
        (f) => 'scale' in f && f.scale === id
    );

/** Only numbers: a formula was frozen when the effect landed */
const timedFlat = (
    p: BattleParticipant,
    id: string,
    all?: BattleParticipant[]
): number =>
    liveActiveEffects(p, all)
        .flatMap((ae) => ae.abilityEffects ?? [])
        .reduce(
            (sum, e) =>
                e.kind === 'modifyStat' &&
                e.stat === 'scale' &&
                e.scale === id &&
                typeof e.flat === 'number'
                    ? sum + e.flat
                    : sum,
            0
        );

/** `own`: with timed changes but without flags, what conditions read while flags are collected */
export function scaleValue(
    p: BattleParticipant,
    id: string,
    all?: BattleParticipant[],
    opts: { own?: true } = {}
): ScaleReading {
    const state = scaleStateOf(p, id);

    if (!state) return { value: 0, ignored: false };

    const ps = withSelf(all ?? [], p);

    const flags = opts.own ? [] : flagsFor(p, id, ps);

    if (flags.some((f) => f.flag === 'scaleIgnore'))
        return { value: 0, ignored: true };

    const thresholds = opts.own
        ? 0
        : (modifiers?.thresholds(ps, p.basicInfo.id, id) ?? 0);

    const value = clamp(
        state.value + timedFlat(p, id, all && ps) + thresholds,
        state.min,
        state.max
    );

    const floors = flags.flatMap((f) =>
        f.flag === 'scaleFloor' ? [f.value] : []
    );

    return {
        value: floors.length ? Math.max(value, ...floors) : value,
        ignored: false,
    };
}

export const scaleChance = (
    p: BattleParticipant,
    id: string,
    all?: BattleParticipant[]
): number =>
    scaleStateOf(p, id)
        ? flagsFor(p, id, withSelf(all ?? [], p)).reduce(
              (sum, f) =>
                  f.flag === 'scaleChance' ? sum + f.percent : sum,
              0
          )
        : 0;
