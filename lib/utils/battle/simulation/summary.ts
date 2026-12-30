import type {
    SideSummary,
    SimBattle,
    SimReport,
} from '@/lib/utils/battle/simulation/types';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

const Z_95 = 1.96;

// below it the normal approximation of the rounds test is too generous
const MIN_ROUNDS_SAMPLE = 30;

const mean = <T>(list: readonly T[], of: (item: T) => number): number =>
    list.length ? list.reduce((sum, x) => sum + of(x), 0) / list.length : 0;

export function summarize(battles: SimBattle[]): SideSummary {
    const ids = battles[0]?.heroes.map((h) => h.id) ?? [];

    return {
        battles: battles.length,
        unfinished: battles.filter((b) => !b.finished).length,
        winRate: mean(battles, (b) => Number(b.won)),
        rounds: mean(battles, (b) => b.rounds),
        standing: mean(battles, (b) => b.heroes.filter((h) => !h.down).length),
        heroes: ids.map((id, i) => {
            const own = battles.map((b) => b.heroes[i]);

            return {
                id,
                downRate: mean(own, (h) => Number(h.down)),
                damage: mean(own, (h) => h.damage),
                hpShare: mean(own, (h) => h.hpShare),
            };
        }),
    };
}

const wins = (battles: SimBattle[]) => battles.filter((b) => b.won).length;

/** Welch's test of the mean length of a battle */
function lengthOf(
    stored: SimBattle[],
    draft: SimBattle[]
): 'shorter' | 'longer' | 'same' {
    if (Math.min(stored.length, draft.length) < MIN_ROUNDS_SAMPLE)
        return 'same';

    const stats = (battles: SimBattle[]) => {
        const m = mean(battles, (b) => b.rounds);

        const squares = battles.reduce((sum, b) => sum + (b.rounds - m) ** 2, 0);

        return { m, error: squares / (battles.length - 1) / battles.length };
    };

    const a = stats(stored);

    const b = stats(draft);

    const gain = b.m - a.m;

    if (Math.abs(gain) <= Z_95 * Math.sqrt(a.error + b.error)) return 'same';

    return gain > 0 ? 'longer' : 'shorter';
}

/**
 * Two-proportion test of the win rates, then of the rounds when wins do not differ;
 * `untouched` when no battle differs at all
 */
export function verdictOf(
    stored: SimBattle[],
    draft: SimBattle[]
): SimReport['verdict'] {
    const n1 = stored.length;

    const n2 = draft.length;

    if (!n1 || !n2) return null;

    if (
        n1 === n2 &&
        stored.every((b, i) => jsonEqual(b, draft[i]))
    )
        return 'untouched';

    const p = (wins(stored) + wins(draft)) / (n1 + n2);

    const bound = Z_95 * Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));

    const gain = wins(draft) / n2 - wins(stored) / n1;

    if (Math.abs(gain) <= bound) return lengthOf(stored, draft);

    return gain > 0 ? 'better' : 'worse';
}

/** A null `draft`: the pack has none */
export const reportOf = (
    stored: SimBattle[],
    draft: SimBattle[] | null,
    stopped: SimReport['stopped']
): SimReport => ({
    stored: summarize(stored),
    draft: draft && summarize(draft),
    verdict: draft && verdictOf(stored, draft),
    stopped,
});
