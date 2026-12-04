import {
    type AutoClass,
    classifyRow,
    type CoverageRow,
    type CoverageSet,
    finalVerdict,
    type Verdict,
} from './classify';
import type { SetVerdicts } from './load';

const AUTO_CLASSES: AutoClass[] = [
    'utility',
    'manual',
    'empty',
    'noteOnly',
    'markUnread',
    'flagUnread',
    'structured',
];

type FinalLabel = Verdict | 'UNREVIEWED';

const LABELS: FinalLabel[] = [
    'FULL',
    'PARTIAL',
    'NONE',
    'NARRATIVE',
    'UNREVIEWED',
];

export interface SetReport {
    set: CoverageSet;
    total: number;
    final: Record<FinalLabel, number>;
    auto: Record<AutoClass, number>;
    topKeys: { key: string; count: number }[];
}

export interface CoverageReport {
    template: string;
    sets: SetReport[];
    staleVerdicts: string[];
}

const zero = <K extends string>(keys: readonly K[]) =>
    Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

interface ReportOptions {
    extraReaders?: ReadonlySet<string>;
    listStale?: boolean;
}

export function buildReport(
    template: string,
    rows: CoverageRow[],
    verdicts: SetVerdicts,
    { extraReaders = new Set(), listStale = true }: ReportOptions = {}
): CoverageReport {
    const readers = new Set([
        ...rows.flatMap((r) => r.readsMarks),
        ...extraReaders,
    ]);

    const bySet = new Map<CoverageSet, SetReport>();

    const keyCounts = new Map<CoverageSet, Map<string, number>>();

    const seen = new Set<string>();

    for (const row of rows) {
        const report =
            bySet.get(row.set) ??
            ({
                set: row.set,
                total: 0,
                final: zero(LABELS),
                auto: zero(AUTO_CLASSES),
                topKeys: [],
            } satisfies SetReport);

        bySet.set(row.set, report);

        const manual = verdicts[row.set]?.[row.slug];

        if (manual) seen.add(`${row.set}/${row.slug}`);

        const auto = classifyRow(row, readers);

        const final = finalVerdict(auto, manual?.verdict);

        report.total++;
        report.auto[auto]++;
        report.final[final]++;

        if (final !== 'FULL' && final !== 'NARRATIVE') {
            const counts = keyCounts.get(row.set) ?? new Map<string, number>();

            keyCounts.set(row.set, counts);

            const keys = manual?.keys.length
                ? manual.keys
                : [manual ? `verdict:${manual.verdict}` : `auto:${auto}`];

            for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
        }
    }

    for (const [set, counts] of keyCounts) {
        const report = bySet.get(set);

        if (!report) continue;

        report.topKeys = [...counts]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, 15)
            .map(([key, count]) => ({ key, count }));
    }

    return {
        template,
        sets: [...bySet.values()].sort((a, b) => a.set.localeCompare(b.set)),
        staleVerdicts: listStale
            ? Object.entries(verdicts)
                  .flatMap(([set, bySlug]) =>
                      Object.keys(bySlug ?? {}).map((slug) => `${set}/${slug}`)
                  )
                  .filter((id) => !seen.has(id))
                  .sort()
            : [],
    };
}

export function shares(s: SetReport): { full: number; partial: number } {
    const base = s.total - s.final.NARRATIVE;

    if (base <= 0) return { full: 0, partial: 0 };

    return { full: s.final.FULL / base, partial: s.final.PARTIAL / base };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function formatReport(report: CoverageReport): string {
    const lines = [`# Ability coverage: ${report.template}`, ''];

    lines.push(
        '| set | total | FULL | PARTIAL | NONE | NARRATIVE | UNREVIEWED | FULL% | PARTIAL% | ' +
            AUTO_CLASSES.join(' | ') +
            ' |',
        '|' + '---|'.repeat(9 + AUTO_CLASSES.length)
    );
    for (const s of report.sets) {
        const sh = shares(s);

        lines.push(
            `| ${s.set} | ${s.total} | ${s.final.FULL} | ${s.final.PARTIAL} | ${s.final.NONE} | ${s.final.NARRATIVE} | ${s.final.UNREVIEWED} | ${pct(sh.full)} | ${pct(sh.partial)} | ${AUTO_CLASSES.map((c) => s.auto[c]).join(' | ')} |`
        );
    }

    for (const s of report.sets) {
        if (s.topKeys.length === 0) continue;

        lines.push('', `## ${s.set}: top keys of non-FULL rows`);
        for (const { key, count } of s.topKeys)
            lines.push(`- ${key}: ${count}`);
    }

    if (report.staleVerdicts.length > 0) {
        lines.push(
            '',
            `## Stale verdict slugs (${report.staleVerdicts.length})`
        );
        for (const slug of report.staleVerdicts) lines.push(`- ${slug}`);
    }

    return lines.join('\n');
}
