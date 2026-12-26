import { RULES_HISTORY } from '@/lib/constants/rules-history';

/** `rows` are newest first */
export function staleVersions(
    rows: readonly { number: number; size: number }[]
): number[] {
    const { maxVersions, maxBytes, keepAlways } = RULES_HISTORY;

    let total = 0;

    return rows.flatMap((row, i) => {
        total += row.size;

        return i >= keepAlways && (i >= maxVersions || total > maxBytes)
            ? [row.number]
            : [];
    });
}
