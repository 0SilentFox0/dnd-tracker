export const DICE_PATTERN = /^(\d+)d(\d+)([+-]\d+)?$/;

export const DICE_TERM_PATTERN = /^(\d+)d(\d+)$/i;

export const normalizeDiceText = (raw: string): string =>
    raw.toLowerCase().replace(/\s+/g, '').replace(/[кkд]/g, 'd');

export type DiceGroup = { count: number; size: number };

export type DiceFormula = { groups: DiceGroup[]; flat: number };

const TERM = /^([+-]?)(\d*)d(\d+)$|^([+-]?)(\d+)$/;

export function parseDice(formula: string): DiceFormula | null {
    const compact = formula.replace(/\s+/g, '').toLowerCase();

    if (!compact) return null;

    const terms = compact.match(/[+-]?[^+-]+/g);

    if (!terms) return null;

    const result: DiceFormula = { groups: [], flat: 0 };

    for (const term of terms) {
        const m = TERM.exec(term);

        if (!m) return null;

        if (m[3] !== undefined) {
            if (m[1] === '-') return null;

            const count = m[2] === '' ? 1 : Number(m[2]);

            const size = Number(m[3]);

            if (count < 1 || size < 1) return null;

            result.groups.push({ count, size });
        } else {
            const value = Number(m[5]);

            result.flat += m[4] === '-' ? -value : value;
        }
    }

    return result;
}

export function averageOf(parsed: DiceFormula): number {
    return parsed.groups.reduce(
        (sum, g) => sum + (g.count * (g.size + 1)) / 2,
        parsed.flat
    );
}

export function maxOf(parsed: DiceFormula): number {
    return parsed.groups.reduce(
        (sum, g) => sum + g.count * g.size,
        parsed.flat
    );
}

export function diceAverage(formula: string): number {
    const parsed = parseDice(formula);

    return parsed ? averageOf(parsed) : 0;
}

export function diceMax(formula: string): number {
    const parsed = parseDice(formula);

    return parsed ? maxOf(parsed) : 0;
}

export function diceCount(formula: string): number {
    return parseDice(formula)?.groups.reduce((sum, g) => sum + g.count, 0) ?? 0;
}

function mergedGroups(formulas: string[]): DiceGroup[] {
    const bySize = new Map<number, number>();

    for (const formula of formulas) {
        for (const g of parseDice(formula)?.groups ?? [])
            bySize.set(g.size, (bySize.get(g.size) ?? 0) + g.count);
    }

    return [...bySize]
        .sort(([a], [b]) => a - b)
        .map(([size, count]) => ({ count, size }));
}

export function mergeDiceFormulas(...formulas: string[]): string {
    return mergedGroups(formulas)
        .map((g) => `${g.count}d${g.size}`)
        .join('+');
}

export function diceSlots(formula: string): number[] {
    return mergedGroups([formula]).flatMap((g) =>
        Array.from({ length: g.count }, () => g.size)
    );
}

export function leadingDice(text: string): DiceGroup | null {
    const m = /^\s*(\d*)\s*d(\d+)/i.exec(text);

    if (!m) return null;

    const count = m[1] === '' ? 1 : Number(m[1]);

    const size = Number(m[2]);

    return count >= 1 && size >= 1 ? { count, size } : null;
}

export function parseDiceLenient(formula: string): DiceFormula {
    const strict = parseDice(formula);

    if (strict) return strict;

    const lead = leadingDice(formula);

    return { groups: [lead ?? { count: 1, size: 6 }], flat: 0 };
}

export function rollGroups(
    groups: DiceGroup[],
    rng: () => number = Math.random
): number[] {
    return groups.flatMap((g) =>
        Array.from({ length: g.count }, () => 1 + Math.floor(rng() * g.size))
    );
}

export function rollDiceList(
    formula: string,
    rng: () => number = Math.random
): number[] {
    return rollGroups(parseDice(formula)?.groups ?? [], rng);
}

export function rollDice(
    formula: string,
    rng: () => number = Math.random
): number {
    const parsed = parseDice(formula);

    if (!parsed) return 0;

    return Math.max(
        0,
        rollDiceList(formula, rng).reduce(
            (sum, roll) => sum + roll,
            parsed.flat
        )
    );
}

export function rollDie(
    sides: number,
    rng: () => number = Math.random
): number {
    return Math.floor(rng() * sides) + 1;
}

export const EXPLODE_SAFETY_CAP = 10;

/** Extra rolls: every max face adds one die (extra dice explode too) until `cap` extra dice */
export function explodeRolls(
    rolls: readonly number[],
    sides: number,
    cap: number,
    rng: () => number
): number[] {
    const extra: number[] = [];

    let pending = rolls.filter((r) => r === sides).length;

    while (pending > 0 && extra.length < cap) {
        const roll = rollDie(sides, rng);

        extra.push(roll);
        pending += roll === sides ? 0 : -1;
    }

    return extra;
}

export function cryptoRandom(): number {
    const buf = new Uint32Array(1);

    crypto.getRandomValues(buf);

    return buf[0] / 2 ** 32;
}

export function pickOne<T>(
    list: readonly T[],
    rng: () => number = Math.random
): T {
    return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

export function forgoDice<T>(amount: T, n: number): T | 0 {
    if (n <= 0 || typeof amount !== 'string') return amount;

    const m = /^(\d+)d(\d+)(.*)$/.exec(amount.trim());

    if (!m) return amount;

    const left = Number(m[1]) - n;

    return left <= 0 ? 0 : (`${left}d${m[2]}${m[3]}` as T);
}

export type DiceMode = (() => number) | 'average' | 'max';

const DICE_TOKEN = /(?<![A-Za-z0-9_])(\d+)d(\d+)(?![A-Za-z0-9_])/g;

/** Replaces every NdM token with its roll/average/max in parentheses; the rest of the formula is untouched */
export function expandDice(formula: string, mode: DiceMode): string {
    return formula.replace(DICE_TOKEN, (_, count: string, size: string) => {
        const n = Number(count);

        const m = Number(size);

        const value =
            mode === 'average'
                ? (n * (m + 1)) / 2
                : mode === 'max'
                  ? n * m
                  : rollDice(`${n}d${m}`, mode);

        return `(${value})`;
    });
}

export const formulaHasDice = (formula: string): boolean =>
    new RegExp(DICE_TOKEN.source).test(formula);
