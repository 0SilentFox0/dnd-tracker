import type {
    CompendiumReport,
    TargetKind,
} from '@/types/content/compendium-import';

/** Content kinds of the report: every one of them, or only those the run has written */
export const reportKinds = (
    { rows }: Pick<CompendiumReport, 'rows'>,
    scope: 'all' | 'written' = 'all'
): TargetKind[] => [
    ...new Set(
        rows
            .filter((row) => scope === 'all' || row.status !== 'unchanged')
            .map((row) => row.kind)
    ),
];
