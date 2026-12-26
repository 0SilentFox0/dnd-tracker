import { DICE_TERM_PATTERN } from '@/lib/utils/common/dice';

const isRoll = (v: unknown): v is { spellRoll: number } =>
    typeof v === 'object' &&
    v !== null &&
    Object.keys(v).length === 1 &&
    typeof (v as { spellRoll?: unknown }).spellRoll === 'number';

const scaled = (dice: string, percent: number): string | undefined => {
    const m = DICE_TERM_PATTERN.exec(dice);

    const n = m ? Math.floor((Number(m[1]) * percent) / 100) : 0;

    return m && n > 0 ? `${n}d${m[2]}` : undefined;
};

/** Replaces `amount: { spellRoll: P }` with the cast dice string scaled by P percent, so a granted ability keeps the cast roll */
export function freezeSpellRoll<T>(value: T, dice: string | undefined): T {
    if (!dice || typeof value !== 'object' || value === null) return value;

    if (Array.isArray(value))
        return value.map((v) => freezeSpellRoll(v, dice)) as T;

    const out: Record<string, unknown> = {};

    for (const [k, v] of Object.entries(value)) {
        const frozen =
            k === 'amount' && isRoll(v)
                ? scaled(dice, v.spellRoll)
                : undefined;

        out[k] = frozen ?? freezeSpellRoll(v, dice);
    }

    return out as T;
}
