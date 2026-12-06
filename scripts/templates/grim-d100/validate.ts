import type { Pack } from '../lib/pack';
import type { PackIssue } from '../systems/types';
import { findForbiddenTerms } from './forbidden-terms';

function stringLeaves(value: unknown): string[] {
    if (typeof value === 'string') return [value];

    if (Array.isArray(value)) return value.flatMap(stringLeaves);

    return value && typeof value === 'object'
        ? Object.values(value).flatMap(stringLeaves)
        : [];
}

const TAG_KEYS = new Set(['tags', 'exceptTags']);

function withoutTagIds(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(withoutTagIds);

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [
            k,
            TAG_KEYS.has(k) ? [] : withoutTagIds(v),
        ])
    );
}

export function forbiddenTermIssues(pack: Pack): PackIssue[] {
    const scan = (
        where: string,
        value: unknown,
        extra: Partial<PackIssue> = {}
    ) =>
        [...new Set(stringLeaves(value).flatMap(findForbiddenTerms))].map(
            (term): PackIssue => ({
                level: 'error',
                message: `${where}: forbidden term "${term}"`,
                ...extra,
            })
        );

    // Engine ids (`chaos` kind, zone tag ids like `nurgle`) are code identifiers, not content text.
    const scanned = (kind: string, row: Record<string, unknown>) => {
        const casting = row.casting as
            | { magic?: { kind?: unknown } }
            | undefined;

        if (kind !== 'spells') return row;

        const clean = withoutTagIds(row) as Record<string, unknown>;

        return casting?.magic?.kind === 'chaos'
            ? { ...clean, casting: { magic: { ...casting.magic, kind: '' } } }
            : clean;
    };

    const rowIssues = Object.entries(pack.rows).flatMap(([kind, rows]) =>
        (rows ?? []).flatMap((row, index) =>
            scan(
                `${kind} #${index + 1}${typeof row.name === 'string' ? ` "${row.name}"` : ''}`,
                scanned(kind, row),
                { kind, slug: row.slug }
            )
        )
    );

    const profiles = (pack.extras['race-profiles'] ?? []) as Array<{
        race: string;
    }>;

    return [
        ...rowIssues,
        ...scan('rules', pack.rules),
        ...profiles.flatMap(({ race }, index) =>
            scan(`race-profiles #${index + 1} "${race}"`, race)
        ),
    ];
}
