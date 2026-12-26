import type { BundleTableDef } from '@/lib/server/templates/bundle';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import { rowHash } from '@/lib/server/templates/sync/hash';
import type { SyncState } from '@/lib/server/templates/sync/types';

export type LinkMethod = 'lineage' | 'exact' | 'localized' | 'manual';

export const LINK_METHODS: readonly LinkMethod[] = [
    'lineage',
    'exact',
    'localized',
    'manual',
];

export type LocalCand = { id: string; name: string; sourceId: string | null };

export type SourceCand = {
    id: string;
    name: string;
    localizedName: string;
    /** `sourceId` of the template row itself (the campaign it was exported from) */
    lineageId: string | null;
};

export type Pair = { sourceId: string; localId: string; method: LinkMethod };

export type Ambiguous = {
    name: string;
    localIds: string[];
    sourceIds: string[];
};

export type KindMatch = {
    pairs: Pair[];
    already: number;
    ambiguous: Ambiguous[];
    unmatchedLocal: LocalCand[];
    unmatchedSource: SourceCand[];
    manualRejected: string[];
};

export const normName = (s: string): string =>
    s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

function byKey<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
    const out = new Map<string, T[]>();

    for (const item of items) {
        const k = key(item);

        if (k) (out.get(k) ?? out.set(k, []).get(k)!).push(item);
    }

    return out;
}

function uniqueByName(
    locals: LocalCand[],
    sources: SourceCand[],
    sourceName: (s: SourceCand) => string
) {
    const l = byKey(locals, (x) => normName(x.name));

    const s = byKey(sources, (x) => normName(sourceName(x)));

    const pairs: Array<[string, string]> = [];

    const ambiguous: Ambiguous[] = [];

    for (const [name, ls] of l) {
        const ss = s.get(name);

        if (!ss) continue;

        if (ls.length === 1 && ss.length === 1) pairs.push([ss[0].id, ls[0].id]);
        else
            ambiguous.push({
                name,
                localIds: ls.map((x) => x.id),
                sourceIds: ss.map((x) => x.id),
            });
    }

    return { pairs, ambiguous };
}

/** One-to-one matching of local rows to source rows: lineage > exact name > localized name > manual. */
export function matchKind(
    local: LocalCand[],
    source: SourceCand[],
    manual: Record<string, string> = {}
): KindMatch {
    const sourceIds = new Set(source.map((s) => s.id));

    const takenSources = new Set(
        local.filter((l) => l.sourceId && sourceIds.has(l.sourceId)).map((l) => l.sourceId!)
    );

    const already = takenSources.size;

    let freeLocal = local.filter((l) => !l.sourceId);

    let freeSource = source.filter((s) => !takenSources.has(s.id));

    const pairs: Pair[] = [];

    const ambiguous: Ambiguous[] = [];

    const take = (found: Array<[string, string]>, method: LinkMethod) => {
        const ls = new Set(found.map(([, l]) => l));

        const ss = new Set(found.map(([s]) => s));

        for (const [sourceId, localId] of found)
            pairs.push({ sourceId, localId, method });

        freeLocal = freeLocal.filter((l) => !ls.has(l.id));
        freeSource = freeSource.filter((s) => !ss.has(s.id));
    };

    const claims = byKey(
        freeSource.filter((s) => s.lineageId),
        (s) => s.lineageId!
    );

    const localIds = new Set(freeLocal.map((l) => l.id));

    const lineage: Array<[string, string]> = [];

    for (const [localId, ss] of claims) {
        if (!localIds.has(localId)) continue;

        if (ss.length === 1) lineage.push([ss[0].id, localId]);
        else
            ambiguous.push({
                name: localId,
                localIds: [localId],
                sourceIds: ss.map((s) => s.id),
            });
    }

    take(lineage, 'lineage');

    for (const [method, name] of [
        ['exact', (s: SourceCand) => s.name],
        ['localized', (s: SourceCand) => s.localizedName],
    ] as const) {
        const step = uniqueByName(freeLocal, freeSource, name);

        ambiguous.push(...step.ambiguous);
        take(step.pairs, method);
    }

    const manualRejected: string[] = [];

    const manualPairs: Array<[string, string]> = [];

    for (const [sourceId, localId] of Object.entries(manual)) {
        if (!sourceIds.has(sourceId)) continue;

        const ok =
            freeSource.some((s) => s.id === sourceId) &&
            freeLocal.some((l) => l.id === localId) &&
            !manualPairs.some(([s, l]) => s === sourceId || l === localId);

        if (ok) manualPairs.push([sourceId, localId]);
        else manualRejected.push(`${sourceId} -> ${localId}`);
    }

    take(manualPairs, 'manual');

    const matched = new Set(pairs.flatMap((p) => [p.sourceId, p.localId]));

    return {
        pairs,
        already,
        ambiguous: [
            ...new Map(
                ambiguous
                    .filter(
                        (a) =>
                            ![...a.localIds, ...a.sourceIds].some((id) =>
                                matched.has(id)
                            )
                    )
                    .map((a) => [[...a.localIds, ...a.sourceIds].sort().join(), a])
            ).values(),
        ],
        unmatchedLocal: freeLocal,
        unmatchedSource: freeSource,
        manualRejected,
    };
}

export type SourceRef = {
    table: string;
    row: Record<string, unknown> & { id: string };
};

/** Source ids referenced by linked source rows that are not linked themselves. Table rows only: profile lore/facts refs are not checked here, sync blocks such profile items itself via `requires`. */
export function requiresUnlinked(
    sourceIndex: ReadonlyMap<string, SourceRef>,
    linked: ReadonlySet<string>
): Array<{ from: string; table: string; key: string }> {
    const out: Array<{ from: string; table: string; key: string }> = [];

    for (const id of linked) {
        const src = sourceIndex.get(id);

        if (!src) continue;

        for (const v of collectKeysAndStrings(src.row)) {
            const ref = sourceIndex.get(v);

            if (v !== id && ref && !linked.has(v))
                out.push({ from: id, table: ref.table, key: v });
        }
    }

    return out;
}

export const RULES_LINKED = 'linked';

/** Baseline that keeps linked rows out of `updated`: they get no entry (differences surface as conflicts), unmatched source rows get B=S unless offered as `new`. */
export function linkBaseline(input: {
    tables: ReadonlyArray<BundleTableDef>;
    sourceRows: (table: string) => Array<Record<string, unknown> & { id: string }>;
    linked: ReadonlySet<string>;
    /** Pairs added by this run; with `existing` only these lose their entry, so baselines written by later syncs survive a re-run. */
    newlyLinked?: ReadonlySet<string>;
    offerNew: boolean;
    ruleKeys: readonly string[];
    settingsHash: string;
    existing?: SyncState;
}): SyncState {
    const state: SyncState = input.existing
        ? structuredClone(input.existing)
        : {
              tables: {},
              rules: Object.fromEntries(
                  input.ruleKeys.map((k) => [k, RULES_LINKED])
              ),
              settings: input.settingsHash,
          };

    const dropped = input.existing
        ? (input.newlyLinked ?? new Set<string>())
        : input.linked;

    for (const t of input.tables) {
        const map = (state.tables[t.key] ??= {});

        for (const row of input.sourceRows(t.key)) {
            if (dropped.has(row.id)) delete map[row.id];
            else if (!input.existing && !input.offerNew)
                map[row.id] = rowHash(row, t);
        }

        if (!Object.keys(map).length) delete state.tables[t.key];
    }

    return state;
}
