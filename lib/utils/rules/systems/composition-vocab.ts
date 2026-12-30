import { composition, PRESETS, type SystemSelection } from './catalog';
import { SYSTEM_META, type SystemMeta } from './meta';
import { moduleVocab, type VocabEntry, type VocabKind } from './vocab';

const cache = new WeakMap<
    SystemSelection,
    Map<VocabKind, readonly VocabEntry<VocabKind>[]>
>();

function collect<K extends VocabKind>(
    system: SystemSelection,
    kind: K
): readonly VocabEntry<K>[] {
    const { base, modules } = composition(system);

    const ids = new Set([base, ...modules]);

    const out = new Map<string, VocabEntry<K>>();

    for (const meta of SYSTEM_META as readonly SystemMeta[])
        if (ids.has(meta.module))
            for (const entry of (meta.vocab?.[kind] ??
                []) as readonly VocabEntry<K>[])
                if (!out.has(entry.id)) out.set(entry.id, entry);

    return [...out.values()];
}

/** Entries of the campaign's composition; a composition that declares none, or no known system, gets those of every module */
export function compositionVocab<K extends VocabKind>(
    system: SystemSelection | undefined,
    kind: K
): readonly VocabEntry<K>[] {
    if (!system || !Object.hasOwn(PRESETS, system.key))
        return moduleVocab(kind);

    let kinds = cache.get(system);

    if (!kinds) cache.set(system, (kinds = new Map()));

    let found = kinds.get(kind) as readonly VocabEntry<K>[] | undefined;

    if (!found) kinds.set(kind, (found = collect(system, kind)));

    return found.length ? found : moduleVocab(kind);
}
