export type Verdict = 'FULL' | 'PARTIAL' | 'NONE' | 'NARRATIVE';

export type CoverageSet =
    | 'spells'
    | 'monsterActions'
    | 'feats'
    | 'talents'
    | 'skills'
    | 'units';

export type AutoClass =
    | 'utility'
    | 'manual'
    | 'empty'
    | 'noteOnly'
    | 'markUnread'
    | 'flagUnread'
    | 'structured';

export interface CoverageRow {
    slug: string;
    name: string;
    set: CoverageSet;
    executionMode?: string;
    effects: { kind: string; markId?: string; key?: string }[];
    readsMarks: string[];
    hasAttribute: boolean;
    otherMechanics: boolean;
}

// Every flag key in the schemas has a runtime consumer today; add a key here when its consumer is removed.
export const UNREAD_FLAG_KEYS: ReadonlySet<string> = new Set<string>();

export function classifyRow(
    row: CoverageRow,
    markReaders: ReadonlySet<string>
): AutoClass {
    if (row.executionMode === 'utility') return 'utility';

    if (row.executionMode === 'manual') return 'manual';

    if (row.effects.length === 0 && !row.hasAttribute && !row.otherMechanics)
        return 'empty';

    const real = row.effects.filter((e) => e.kind !== 'note');

    if (real.length === 0)
        return row.hasAttribute || row.otherMechanics
            ? 'structured'
            : 'noteOnly';

    if (
        real.every((e) => e.kind === 'mark' && !markReaders.has(e.markId ?? ''))
    )
        return 'markUnread';

    if (
        real.every(
            (e) => e.kind === 'flag' && UNREAD_FLAG_KEYS.has(e.key ?? '')
        )
    )
        return 'flagUnread';

    return 'structured';
}

export function finalVerdict(
    auto: AutoClass,
    manual?: Verdict
): Verdict | 'UNREVIEWED' {
    if (manual === 'NARRATIVE') return 'NARRATIVE';

    switch (auto) {
        case 'manual':
        case 'empty':
        case 'noteOnly':
        case 'markUnread':
            return 'NONE';
        case 'flagUnread':
            if (!manual) return 'UNREVIEWED';

            return manual === 'FULL' ? 'PARTIAL' : manual;
        case 'utility':
        case 'structured':
            return manual ?? 'UNREVIEWED';
    }
}
