import { type Entry, type Power, scaleEntries } from './enemy-scale';
import type { UnitStats } from './stats';

import {
    BALANCE_TOLERANCE,
    HINT_MAX_STEPS,
    MAX_UNIT_QUANTITY,
} from '@/lib/constants/battle-balance';

export interface BalanceHintChange {
    unitId: string;
    name: string;
    delta: number;
}

export interface BalanceHint {
    kind: 'weak' | 'excess';
    changes: BalanceHintChange[];
}

export type BalanceVerdict = 'even' | 'weak' | 'excess' | 'empty';

export function verdictOf(target: Power, reached: Power): BalanceVerdict {
    const rh = target.hp > 0 ? reached.hp / target.hp : 1;

    const rd = target.dpr > 0 ? reached.dpr / target.dpr : 1;

    if (rh < 1 - BALANCE_TOLERANCE || rd < 1 - BALANCE_TOLERANCE) return 'weak';

    if (rh > 1 + BALANCE_TOLERANCE || rd > 1 + BALANCE_TOLERANCE)
        return 'excess';

    return 'even';
}

function misfit(target: Power, reached: Power): number {
    const l = (a: number, b: number) =>
        a > 0 && b > 0 ? Math.abs(Math.log(a / b)) : 0;

    return l(reached.hp, target.hp) + l(reached.dpr, target.dpr);
}

function withDelta(entries: Entry[], unit: UnitStats, delta: number): Entry[] {
    const next = entries
        .map((e) =>
            e.unit.unitId === unit.unitId
                ? { ...e, quantity: e.quantity + delta }
                : e
        )
        .filter((e) => e.quantity > 0);

    if (!entries.some((e) => e.unit.unitId === unit.unitId) && delta > 0)
        next.push({ unit, quantity: delta });

    return next;
}

export type ScaleFn = (entries: Entry[]) => ReturnType<typeof scaleEntries>;

export function suggestHint(
    kind: 'weak' | 'excess',
    target: Power,
    entries: Entry[],
    pool: UnitStats[],
    scale: ScaleFn
): BalanceHint | null {
    let current = entries;

    let fit = misfit(target, scale(current).reached);

    const changes = new Map<string, BalanceHintChange>();

    for (let step = 0; step < HINT_MAX_STEPS; step++) {
        const verdict = verdictOf(target, scale(current).reached);

        if (verdict !== kind) break;

        const delta = kind === 'weak' ? 1 : -1;

        const own = current
            .map((e) => e.unit)
            .filter((u) =>
                kind === 'excess'
                    ? true
                    : (current.find((e) => e.unit.unitId === u.unitId)
                          ?.quantity ?? 0) < MAX_UNIT_QUANTITY
            );

        const tiers = new Set(current.map((e) => e.unit.level));

        const neighbours =
            kind === 'weak'
                ? pool.filter(
                      (u) =>
                          !current.some((e) => e.unit.unitId === u.unitId) &&
                          [...tiers].some((t) => Math.abs(t - u.level) <= 1)
                  )
                : [];

        let best: { unit: UnitStats; entries: Entry[]; fit: number } | null =
            null;

        for (const group of [own, neighbours]) {
            for (const unit of group) {
                if (
                    kind === 'excess' &&
                    current.length === 1 &&
                    current[0].quantity <= 1
                )
                    continue;

                const entries = withDelta(current, unit, delta);

                const f = misfit(target, scale(entries).reached);

                if (f < fit - 1e-9 && (!best || f < best.fit))
                    best = { unit, entries, fit: f };
            }

            if (best) break;
        }

        if (!best) break;

        current = best.entries;
        fit = best.fit;

        const prev = changes.get(best.unit.unitId);

        changes.set(best.unit.unitId, {
            unitId: best.unit.unitId,
            name: best.unit.name,
            delta: (prev?.delta ?? 0) + delta,
        });
    }

    const list = [...changes.values()].filter((c) => c.delta !== 0);

    return list.length > 0 ? { kind, changes: list } : null;
}
