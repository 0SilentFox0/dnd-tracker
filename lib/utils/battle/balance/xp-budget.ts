import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

/** What the system calls an easy or a hard fight, by the XP of the monsters */
export interface EncounterBudget {
    /** Keys of `battleTerms.encounterDifficulty`, the easiest first */
    difficulties: readonly string[];
    defaultDifficulty: string;
    /** XP of the whole party per difficulty, in the order of `difficulties` */
    thresholds(heroLevels: readonly number[]): readonly number[];
    /** Factor on the monsters' XP for fighting several at once */
    multiplier(monsters: number, partySize: number): number;
}

/** Undefined when the campaign scales enemies instead or its system has no XP budget */
export const encounterBudgetOf = (
    rules: Ruleset
): EncounterBudget | undefined =>
    rules.encounters.balance === 'xp'
        ? ruleSystemOf(rules).progression.encounterBudget?.(rules)
        : undefined;

export const resolveDifficulty = (
    budget: EncounterBudget,
    v: string | null | undefined
): string =>
    v && budget.difficulties.includes(v) ? v : budget.defaultDifficulty;

const partyThresholds = (
    budget: EncounterBudget,
    heroLevels: readonly number[]
): Record<string, number> => {
    const sums = budget.thresholds(heroLevels);

    return Object.fromEntries(budget.difficulties.map((k, i) => [k, sums[i]]));
};

export interface XpEnemy {
    unitId: string;
    quantity: number;
    xp: number | null;
}

export interface XpBudgetResult {
    enemyXp: number;
    adjustedXp: number;
    multiplier: number;
    thresholds: Record<string, number>;
    /** A difficulty of the budget, or `trivial` below the easiest one */
    difficulty: string;
    missingCr: string[];
}

export function computeXpBudget({
    budget,
    heroLevels,
    enemies,
}: {
    budget: EncounterBudget;
    heroLevels: number[];
    enemies: XpEnemy[];
}): XpBudgetResult {
    const counted = enemies.filter((e) => e.xp !== null && e.quantity > 0);

    const missingCr = [
        ...new Set(enemies.filter((e) => e.xp === null).map((e) => e.unitId)),
    ];

    const enemyXp = counted.reduce(
        (sum, e) => sum + (e.xp ?? 0) * e.quantity,
        0
    );

    const monsters = counted.reduce((sum, e) => sum + e.quantity, 0);

    const multiplier = budget.multiplier(monsters, heroLevels.length);

    const adjustedXp = Math.round(enemyXp * multiplier);

    const thresholds = partyThresholds(budget, heroLevels);

    const reached = budget.difficulties.filter(
        (k) => thresholds[k] > 0 && adjustedXp >= thresholds[k]
    );

    return {
        enemyXp,
        adjustedXp,
        multiplier,
        thresholds,
        difficulty: reached.at(-1) ?? 'trivial',
        missingCr,
    };
}

export interface XpCandidate {
    unitId: string;
    xp?: number;
    raceId: string | null;
    summon?: boolean;
}

export function pickXpRoster(input: {
    budget: EncounterBudget;
    heroLevels: number[];
    library: XpCandidate[];
    difficulty: string;
    raceId?: string | null;
    maxQuantity?: number;
}): { unitId: string; quantity: number } | null {
    const {
        budget,
        heroLevels,
        library,
        difficulty,
        raceId,
        maxQuantity = 10,
    } = input;

    const thresholds = partyThresholds(budget, heroLevels);

    const order = budget.difficulties;

    const target = thresholds[difficulty] ?? 0;

    if (target <= 0) return null;

    const next = order[order.indexOf(difficulty) + 1];

    const upper = next ? (thresholds[next] ?? Infinity) : target * 1.5;

    let best: { unitId: string; quantity: number; score: number } | null = null;

    for (const u of library) {
        if (!u.xp || u.summon || (raceId && u.raceId !== raceId)) continue;

        for (let quantity = 1; quantity <= maxQuantity; quantity += 1) {
            const adjusted = computeXpBudget({
                budget,
                heroLevels,
                enemies: [{ unitId: u.unitId, quantity, xp: u.xp }],
            }).adjustedXp;

            if (adjusted >= upper) break;

            const score =
                adjusted >= target
                    ? adjusted - target
                    : upper + target - adjusted;

            const better =
                !best ||
                score < best.score ||
                (score === best.score &&
                    (quantity < best.quantity ||
                        (quantity === best.quantity &&
                            u.unitId < best.unitId)));

            if (better) best = { unitId: u.unitId, quantity, score };
        }
    }

    return best && { unitId: best.unitId, quantity: best.quantity };
}
