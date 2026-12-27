import { SYSTEM_META, type SystemKind, type SystemMeta } from './meta';

import { CORE_CONTENT_KINDS } from '@/lib/constants/content/kinds';

/** The preset flagged `fallback` in meta; only for previews and fallbacks where no rules exist. */
export const FALLBACK_SYSTEM_KEY: string = SYSTEM_META.find(
    (m) => 'fallback' in m
)!.keys[0];

/** An entry of `rules.system.modules`: a module id, or `-id` for a builtin module that is switched off */
export const MODULE_ID_RE = /^-?[a-z0-9]+$/;

/** Ids of removed modules: campaigns, pinned battles, template versions and backups still list them, every reader skips them */
export const RETIRED_MODULES: readonly string[] = [
    'unitstacks',
    'retaliation',
    'morale',
    'opportunity',
];

export interface SystemSelection {
    key: string;
    modules?: readonly string[];
}

export interface Composition {
    base: string;
    modules: readonly string[];
}

export type CompositionIssueCode =
    | 'unknownKey'
    | 'unknownModule'
    | 'wrongBase'
    | 'missingRequires'
    | 'conflict'
    | 'duplicateClaim'
    | 'cycle'
    | 'sectionCollision';

export interface CompositionIssue {
    code: CompositionIssueCode;
    module?: string;
    detail?: string;
}

export type Metas = readonly SystemMeta[];

export const ALL_META: Metas = SYSTEM_META;

export const kindOf = (meta: SystemMeta): SystemKind => meta.kind ?? 'base';

export const presetsOf = (
    metas: Metas = ALL_META
): Record<string, Composition> => {
    const presets: Record<string, Composition> = {};

    for (const meta of metas) {
        if (kindOf(meta) === 'base')
            for (const key of meta.keys)
                presets[key] = { base: meta.module, modules: [] };
        else if (kindOf(meta) === 'preset' && meta.preset)
            for (const key of meta.keys)
                presets[key] = {
                    base: meta.preset.base,
                    modules: meta.preset.modules,
                };
    }

    return presets;
};

export const PRESETS: Readonly<Record<string, Composition>> = presetsOf();

/** A bare base that presets are built on is configured only in the module wizard, not picked as a system. */
export const selectableKeysOf = (
    keys: readonly string[],
    metas: Metas = ALL_META
): string[] => {
    const presetBases = new Set(
        metas.flatMap((m) =>
            kindOf(m) === 'preset' && m.preset ? [m.preset.base] : []
        )
    );

    const hidden = new Set(
        metas
            .filter((m) => kindOf(m) === 'base' && presetBases.has(m.module))
            .flatMap((m) => m.keys)
    );

    return keys.filter((key) => !hidden.has(key));
};

export const moduleMetaOf = (
    id: string,
    metas: Metas = ALL_META
): SystemMeta | undefined => metas.find((m) => m.module === id);

const sortedUnique = (ids: readonly string[]): string[] =>
    [...new Set(ids)].sort();

const negationOf = (id: string): string => `-${id}`;

const isRetired = (entry: string): boolean =>
    RETIRED_MODULES.some((id) => entry === id || entry === negationOf(id));

const builtinsOf = (base: string, metas: Metas): string[] =>
    metas
        .filter((m) => m.builtin && m.requires?.includes(base))
        .map((m) => m.module);

export function composition(
    system: SystemSelection,
    metas: Metas = ALL_META
): Composition {
    const presets = presetsOf(metas);

    const preset = Object.hasOwn(presets, system.key)
        ? presets[system.key]
        : undefined;

    if (!preset) throw new Error(`Unknown rule system: ${system.key}`);

    const listed = (system.modules ?? preset.modules).filter(
        (entry) => !isRetired(entry)
    );

    const builtins = builtinsOf(preset.base, metas);

    const negations = new Set(builtins.map(negationOf));

    // an entry unknown to this base stays in: `unknownIds` reports it and resolving it throws
    return {
        base: preset.base,
        modules: sortedUnique([
            ...builtins.filter((id) => !listed.includes(negationOf(id))),
            ...listed.filter((entry) => !negations.has(entry)),
        ]),
    };
}

/** The list as `rules.system.modules` keeps it: optional modules by id, builtin ones only as negations; `composition().modules` written back would switch them on again */
export function storedModules(
    system: SystemSelection,
    metas: Metas = ALL_META
): string[] {
    const { base, modules } = composition(system, metas);

    const builtins = builtinsOf(base, metas);

    return sortedUnique([
        ...modules.filter((id) => !builtins.includes(id)),
        ...builtins.filter((id) => !modules.includes(id)).map(negationOf),
    ]);
}

/** For write requests only: a `fixed` module has no switch, but a stored list without it still reads */
export function missingFixed(
    system: SystemSelection,
    metas: Metas = ALL_META
): CompositionIssue[] {
    const { base, modules } = composition(system, metas);

    return builtinsOf(base, metas)
        .filter(
            (id) =>
                !modules.includes(id) &&
                moduleMetaOf(id, metas)?.toggle === 'fixed'
        )
        .map((id) => ({ code: 'missingRequires', module: base, detail: id }));
}

export function unknownIds(
    system: SystemSelection,
    metas: Metas = ALL_META
): CompositionIssue[] {
    const presets = presetsOf(metas);

    if (!Object.hasOwn(presets, system.key))
        return [{ code: 'unknownKey', detail: system.key }];

    const negations = builtinsOf(presets[system.key].base, metas).map(
        negationOf
    );

    return (system.modules ?? [])
        .filter((id) => {
            if (isRetired(id) || negations.includes(id)) return false;

            const meta = moduleMetaOf(id, metas);

            return !meta || kindOf(meta) !== 'addon';
        })
        .map((id) => ({ code: 'unknownModule', module: id }));
}

export interface CatalogEntry {
    id: string;
    kind: SystemKind;
    requires: readonly string[];
    conflicts: readonly string[];
    toggle: Required<SystemMeta>['toggle'];
    nameKey: string;
    summaryKey: string;
}

export interface ModuleCatalog {
    bases: CatalogEntry[];
    addons: CatalogEntry[];
    presets: (CatalogEntry & { key: string; composition: Composition })[];
}

const entryOf = (meta: SystemMeta): CatalogEntry => ({
    id: meta.module,
    kind: kindOf(meta),
    requires: meta.requires ?? [],
    conflicts: meta.conflicts ?? [],
    toggle: meta.toggle ?? 'free',
    nameKey: `gameTerms.module.${meta.module}.name`,
    summaryKey: `gameTerms.module.${meta.module}.summary`,
});

export function moduleCatalog(metas: Metas = ALL_META): ModuleCatalog {
    const presets = presetsOf(metas);

    return {
        bases: metas.filter((m) => kindOf(m) === 'base').map(entryOf),
        addons: metas.filter((m) => kindOf(m) === 'addon').map(entryOf),
        presets: Object.entries(presets).map(([key, composition]) => ({
            ...entryOf(
                moduleMetaOf(composition.base, metas) ?? {
                    module: composition.base,
                    keys: [],
                    i18n: {},
                }
            ),
            key,
            composition,
        })),
    };
}

/** What a request may put into `rules.system.modules` */
export const listableModules = (metas: Metas = ALL_META): string[] =>
    metas
        .filter((m) => kindOf(m) === 'addon' && m.toggle !== 'fixed')
        .map((m) => (m.builtin ? negationOf(m.module) : m.module));

export interface ModuleToggle {
    id: string;
    active: boolean;
    available: boolean;
    reason?: {
        code: 'missingRequires' | 'conflict' | 'requiredBy';
        module: string;
    };
    toggle: Required<SystemMeta>['toggle'];
}

const isBaseMeta = (meta: SystemMeta | undefined): boolean =>
    !!meta && kindOf(meta) === 'base';

export function moduleToggles(
    system: SystemSelection,
    metas: Metas = ALL_META
): ModuleToggle[] {
    const { base, modules } = composition(system, metas);

    const active = new Set(modules);

    return metas
        .filter((m) => kindOf(m) === 'addon' && m.toggle !== 'fixed')
        .filter((m) => {
            const bases = (m.requires ?? []).filter((r) =>
                isBaseMeta(moduleMetaOf(r, metas))
            );

            return bases.length === 0 || bases.includes(base);
        })
        .map((meta): ModuleToggle => {
            const isActive = active.has(meta.module);

            const dependent = isActive
                ? modules.find((id) =>
                      moduleMetaOf(id, metas)?.requires?.includes(meta.module)
                  )
                : undefined;

            const missing = isActive
                ? undefined
                : (meta.requires ?? []).find(
                      (r) =>
                          !active.has(r) && !isBaseMeta(moduleMetaOf(r, metas))
                  );

            const conflicting = isActive
                ? undefined
                : modules.find(
                      (id) =>
                          meta.conflicts?.includes(id) ||
                          moduleMetaOf(id, metas)?.conflicts?.includes(
                              meta.module
                          )
                  );

            const reason: ModuleToggle['reason'] = dependent
                ? { code: 'requiredBy', module: dependent }
                : missing
                  ? { code: 'missingRequires', module: missing }
                  : conflicting
                    ? { code: 'conflict', module: conflicting }
                    : undefined;

            return {
                id: meta.module,
                active: isActive,
                available: !reason,
                ...(reason && { reason }),
                toggle: meta.toggle ?? 'free',
            };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
}

/** Always an explicit full list: `[]` is the base with its builtin modules, not "preset default" */
export function withModule(
    system: SystemSelection,
    id: string,
    on: boolean,
    metas: Metas = ALL_META
): SystemSelection {
    const { base } = composition(system, metas);

    const isBuiltin = builtinsOf(base, metas).includes(id);

    const entry = isBuiltin ? negationOf(id) : id;

    const others = storedModules(system, metas).filter((m) => m !== entry);

    return {
        key: system.key,
        modules: isBuiltin === on ? others : sortedUnique([...others, entry]),
    };
}

export function moduleChange(
    current: SystemSelection,
    next: SystemSelection,
    metas: Metas = ALL_META
): { changed: boolean; added: string[]; removed: string[]; setup: string[] } {
    const before = new Set(composition(current, metas).modules);

    const after = new Set(composition(next, metas).modules);

    const added = [...after].filter((id) => !before.has(id)).sort();

    const removed = [...before].filter((id) => !after.has(id)).sort();

    const setup = [...added, ...removed]
        .filter((id) => moduleMetaOf(id, metas)?.toggle === 'setup')
        .sort();

    return {
        changed: current.key !== next.key || added.length + removed.length > 0,
        added,
        removed,
        setup,
    };
}

export function contentKindsOf(
    system: SystemSelection,
    metas: Metas = ALL_META
): ReadonlySet<string> {
    const { base, modules } = composition(system, metas);

    const kinds = new Set<string>(CORE_CONTENT_KINDS);

    for (const id of [base, ...modules])
        for (const kind of moduleMetaOf(id, metas)?.contentKinds ?? [])
            kinds.add(kind);

    return kinds;
}

export function dmSectionsOf(
    system: SystemSelection,
    metas: Metas = ALL_META
): ReadonlySet<string> {
    const { base, modules } = composition(system, metas);

    return new Set(
        [base, ...modules].flatMap(
            (id) => moduleMetaOf(id, metas)?.dmSections ?? []
        )
    );
}

export const ownerOfContentKind = (
    kind: string,
    metas: Metas = ALL_META
): string | undefined =>
    metas.find((m) => m.contentKinds?.includes(kind))?.module;
