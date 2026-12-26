import { isRecord } from '@/lib/utils/common/records/is-record';

export interface ChoiceSummaryItem {
    id: string;
    label: string;
    count: number;
}

export interface ChoiceSummary {
    items: ChoiceSummaryItem[];
    more: number;
}

/** `choices` is the opaque column of a system: only what a pill shows is read */
export function summarizeChoices(
    choices: readonly unknown[],
    limit = 2
): ChoiceSummary {
    const rows = choices.filter(isRecord);

    const items = rows.slice(0, limit).map((c) => ({
        id: String(c.id),
        label: String(c.label),
        count: typeof c.count === 'number' ? c.count : 1,
    }));

    return { items, more: Math.max(0, rows.length - limit) };
}
