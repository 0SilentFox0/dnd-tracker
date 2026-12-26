import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { clamp } from '@/lib/utils/common/clamp';
import { DICE_TERM_PATTERN } from '@/lib/utils/common/dice';
import type { ClassColumn } from '@/systems/d20/types/classes';

export type ColumnValue = number | string;

const DIE_ONLY = /^d(\d+)$/i;

const NUMBER = /^([+-]?\d+)/;

export function parseColumnValue(cell: string | undefined): ColumnValue | null {
    const s = (cell ?? '').trim();

    if (!s) return null;

    const die = DIE_ONLY.exec(s);

    if (die) return `1d${die[1]}`;

    const dice = DICE_TERM_PATTERN.exec(s);

    if (dice) return `${dice[1]}d${dice[2]}`;

    const n = NUMBER.exec(s);

    return n ? Number(n[1]) : null;
}

export const cellIndex = (level: number) =>
    clamp(level, 1, MAX_CLASS_LEVEL) - 1;

export const columnValueAt = (
    column: ClassColumn,
    level: number
): ColumnValue | null => parseColumnValue(column.values[cellIndex(level)]);
