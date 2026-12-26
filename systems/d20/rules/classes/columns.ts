import type { ErrorIssue } from '@/lib/constants/api-errors';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import {
    cellIndex,
    parseColumnValue,
} from '@/systems/d20/rules/classes/column-value';
import type {
    ClassColumn,
    ResolvedClassEntry,
} from '@/systems/d20/types/classes';

export function classColumnIssues(
    columns: readonly ClassColumn[]
): ErrorIssue[] {
    const issues: ErrorIssue[] = [];

    const seen = new Set<string>();

    columns.forEach((c, i) => {
        if (seen.has(c.key))
            issues.push({
                path: [i, 'key'],
                message: 'classes.validation.columnKeyRepeated',
                params: { key: c.key },
            });

        seen.add(c.key);

        if (!c.pool) return;

        c.values.forEach((v, l) => {
            if (v.trim() && typeof parseColumnValue(v) !== 'number')
                issues.push({
                    path: [i, 'values', l],
                    message: 'classes.validation.poolNotNumber',
                    params: { label: c.label, level: l + 1 },
                });
        });
    });

    return issues;
}

export function parseColumnValuesText(text: string): string[] {
    const cells = text.split(',').map((s) => s.trim());

    return Array.from({ length: MAX_CLASS_LEVEL }, (_, i) => cells[i] ?? '');
}

export function classTableText(entry: {
    name: string;
    level: number;
    columns: readonly ClassColumn[];
}): string {
    const cells = entry.columns.flatMap((c) => {
        const raw = c.values[cellIndex(entry.level)]?.trim();

        return raw ? [`${c.label} ${raw}`] : [];
    });

    return [`${entry.name} ${entry.level}`, ...cells].join(' · ');
}

export const classTableLines = (
    entries: readonly ResolvedClassEntry[]
): string[] =>
    entries.flatMap((e) =>
        e.class
            ? [
                  classTableText({
                      name: e.class.name,
                      level: e.level,
                      columns: e.class.columns ?? [],
                  }),
              ]
            : []
    );
