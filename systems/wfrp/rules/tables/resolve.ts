import { DEFAULT_TABLES, type ResolvedRow } from './defaults';
import { rollTable } from './roll-table';

import { dynamicTextRef, type Ruleset } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { TableSlot } from '@/systems/wfrp/rules/tables/schema';
import type { LogLine } from '@/types/text';

export function resolveTable(
    rules: Pick<Ruleset, 'tables'>,
    slot: TableSlot
): readonly ResolvedRow[] {
    return rules.tables[slot] ?? DEFAULT_TABLES[slot];
}

export function rollSlot(
    rules: Pick<Ruleset, 'tables'>,
    slot: TableSlot,
    rng: Rng,
    preset?: number,
    offset = 0
): { index: number; row: ResolvedRow; roll: number } {
    return rollTable(resolveTable(rules, slot), rng, preset, offset);
}

export const rowText = (row: ResolvedRow): LogLine =>
    row.textKey ? dynamicTextRef(row.textKey) : (row.text ?? '');
