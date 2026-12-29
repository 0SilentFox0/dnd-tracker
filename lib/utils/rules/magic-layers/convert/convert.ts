import { packMarks } from './marks';
import type { MagicMarks, Reserve, ReserveUnit } from './types';

import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { clamp } from '@/lib/utils/common/clamp';

type UnitReserve = Extract<Reserve, { units: ReserveUnit[] }>;

const usedAt = (
    kind: UnitReserve['kind'],
    key: string | null,
    marks: MagicMarks
): number => {
    if (key === null) return 0;

    return kind === 'slots'
        ? (marks.slotsSpent?.[key] ?? 0)
        : (marks.charges?.[key]?.used ?? 0);
};

/** Spent and whole, weighed by the value of every unit (mana: the mana itself) */
export function spentOf(
    r: Reserve,
    marks: MagicMarks
): { spent: number; total: number } {
    if (r.kind === 'none') return { spent: 0, total: 0 };

    if (r.kind === 'mana')
        return {
            spent: Math.min(marks.charges?.[MANA_KEY]?.used ?? 0, r.max),
            total: r.max,
        };

    return r.units.reduce(
        (sum, u) => ({
            spent:
                sum.spent +
                u.value * Math.min(usedAt(r.kind, u.key, marks), u.max),
            total: sum.total + u.value * u.max,
        }),
        { spent: 0, total: 0 }
    );
}

/** The same share of every unit, then the rest from the strongest down; never more than `budget` */
export function spread(
    units: readonly ReserveUnit[],
    budget: number
): number[] {
    const total = units.reduce((n, u) => n + u.value * u.max, 0);

    const share = total > 0 ? Math.min(1, budget / total) : 0;

    const spent = units.map((u) => Math.floor(u.max * share));

    let left = budget - units.reduce((n, u, i) => n + u.value * spent[i], 0);

    const strongest = units
        .map((u, i) => ({ ...u, i }))
        .sort(
            (a, b) =>
                b.value - a.value || (a.key ?? '').localeCompare(b.key ?? '')
        );

    for (const { i, value, max } of strongest) {
        const more = clamp(Math.floor(left / value), 0, max - spent[i]);

        spent[i] += more;
        left -= more * value;
    }

    return spent;
}

/** The marks the new reserve already owns, cut to its size */
function ownMarks(to: Exclude<Reserve, { kind: 'none' }>, marks: MagicMarks) {
    const slotsSpent: NonNullable<MagicMarks['slotsSpent']> = {};

    const charges: NonNullable<MagicMarks['charges']> = {};

    const units =
        to.kind === 'mana' ? [{ key: MANA_KEY, max: to.max }] : to.units;

    for (const { key, max } of units) {
        if (key === null) continue;

        if (to.kind === 'slots') {
            const used = Math.min(marks.slotsSpent?.[key] ?? 0, max);

            if (used > 0) slotsSpent[key] = used;
        } else {
            const charge = marks.charges?.[key];

            const used = Math.min(charge?.used ?? 0, max);

            if (charge && used > 0) charges[key] = { ...charge, used };
        }
    }

    return packMarks({ slotsSpent, charges });
}

/** The marks after the payment changes: the same share of the reserve stays spent */
export function convertMarks(
    from: Reserve,
    to: Reserve,
    marks: MagicMarks
): MagicMarks {
    // nothing to count it in: the old marks wait on the sheet
    if (to.kind === 'none') return marks;

    if (from.kind === 'none') return ownMarks(to, marks);

    const { spent, total } = spentOf(from, marks);

    if (to.kind === 'mana') {
        const used = total > 0 ? Math.floor((spent * to.max) / total) : 0;

        return used > 0
            ? { charges: { [MANA_KEY]: { used, ...to.refill } } }
            : {};
    }

    // multiplied first, so that 130 × 270 / 270 stays exactly 130
    const budget =
        total > 0 ? (spent * spentOf(to, {}).total) / total : 0;

    const counts = spread(to.units, budget);

    const slotsSpent: NonNullable<MagicMarks['slotsSpent']> = {};

    const charges: NonNullable<MagicMarks['charges']> = {};

    to.units.forEach(({ key, refill }, i) => {
        const used = counts[i];

        if (key === null || used <= 0) return;

        if (to.kind === 'slots') slotsSpent[key] = used;
        else charges[key] = { used, ...(refill ?? { rest: 'long' }) };
    });

    return packMarks({ slotsSpent, charges });
}
