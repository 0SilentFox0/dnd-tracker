import {
    SYSTEM_META,
    type SystemMeta,
    type VocabKind,
    type VocabShapes,
} from '@/lib/utils/rules/systems/meta';

export type { VocabKind, VocabShapes };

export type VocabEntry<K extends VocabKind> = VocabShapes[K];

type Metas = (typeof SYSTEM_META)[number];

export type ModuleVocabId<K extends VocabKind> = Metas extends infer M
    ? M extends {
          readonly vocab: {
              readonly [P in K]: readonly { readonly id: infer I }[];
          };
      }
        ? I
        : never
    : never;

/** Ids of entries that carry the literal flag `F`, e.g. the action types a server attack may be labelled with */
export type ModuleVocabFlagged<
    K extends VocabKind,
    F extends string,
> = Metas extends infer M
    ? M extends {
          readonly vocab: {
              readonly [P in K]: readonly (infer E)[];
          };
      }
        ? E extends { readonly id: infer I } & { readonly [P in F]: true }
            ? I
            : never
        : never
    : never;

const entries = new Map<VocabKind, readonly VocabEntry<VocabKind>[]>();

/** Entries of every installed module, not only the campaign's composition, so stored data renders with a module off */
export function moduleVocab<K extends VocabKind>(
    kind: K
): readonly VocabEntry<K>[] {
    const cached = entries.get(kind);

    if (cached) return cached as readonly VocabEntry<K>[];

    const seen = new Set<string>();

    const out: VocabEntry<K>[] = [];

    for (const meta of SYSTEM_META as readonly SystemMeta[]) {
        for (const entry of (meta.vocab?.[kind] ??
            []) as readonly VocabEntry<K>[]) {
            if (seen.has(entry.id)) continue;

            seen.add(entry.id);
            out.push(entry);
        }
    }

    entries.set(kind, out);

    return out;
}

/** Module id owning the first entry of `kind` with this id */
export function vocabOwner(kind: VocabKind, id: string): string | undefined {
    return (SYSTEM_META as readonly SystemMeta[]).find((meta) =>
        (meta.vocab?.[kind] as readonly { id: string }[] | undefined)?.some(
            (e) => e.id === id
        )
    )?.module;
}

export const vocabIds = (kind: VocabKind): ReadonlySet<string> =>
    new Set(moduleVocab(kind).map((e) => e.id));
