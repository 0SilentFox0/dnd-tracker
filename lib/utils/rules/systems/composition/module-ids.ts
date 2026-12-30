import {
    composition,
    moduleMetaOf,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';

/** The base, its addons and everything they `requires`; a builtin module also when switched off: the base reads stored data with all of them */
export function moduleIdsOf(system: SystemSelection): string[] {
    const { base, modules } = composition(system);

    const builtin = composition({ key: system.key, modules: [] }).modules;

    const ids = new Set<string>();

    const visit = (id: string) => {
        if (ids.has(id)) return;

        ids.add(id);
        moduleMetaOf(id)?.requires?.forEach(visit);
    };

    [base, ...builtin, ...modules].forEach(visit);

    return [...ids];
}
