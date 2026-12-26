import { installUiModules, isUiInstalled } from './lookup';
import type { SystemUi } from './types';

import {
    type AbilityModule,
    installAbilityModules,
} from '@/lib/utils/abilities/registry/install';
import {
    composition,
    moduleMetaOf,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { setSystemPreloader } from '@/lib/utils/rules/systems/composition/preload';
import type { ModuleEntry } from '@/lib/utils/rules/systems/composition/resolve';
import { installModules, isInstalled } from '@/lib/utils/rules/systems/lookup';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

interface Loader {
    rules: () => Promise<ModuleEntry<RuleSystemDefinition>>;
    ui?: () => Promise<ModuleEntry<SystemUi>>;
    ability?: () => Promise<AbilityModule>;
}

export const LOADERS: Record<string, Loader> = {
    // <systems:generated>
    artifactsets: {
        rules: () =>
            import('@/systems/artifactsets').then((m) => m.ARTIFACTSETS_MODULE),
        ui: () =>
            import('@/systems/artifactsets/ui').then(
                (m) => m.ARTIFACTSETS_MODULE_UI
            ),
    },
    d20: {
        rules: () => import('@/systems/d20').then((m) => m.D20_MODULE),
        ui: () => import('@/systems/d20/ui').then((m) => m.D20_MODULE_UI),
        ability: () =>
            import('@/systems/d20/rules/ability-install').then(
                (m) => m.D20_ABILITY_MODULE
            ),
    },
    deathsaves: {
        rules: () =>
            import('@/systems/deathsaves').then((m) => m.DEATHSAVES_MODULE),
        ui: () =>
            import('@/systems/deathsaves/ui').then(
                (m) => m.DEATHSAVES_MODULE_UI
            ),
        ability: () =>
            import('@/systems/deathsaves/rules/ability-install').then(
                (m) => m.DEATHSAVES_ABILITY_MODULE
            ),
    },
    heroscaling: {
        rules: () =>
            import('@/systems/heroscaling').then((m) => m.HEROSCALING_MODULE),
        ui: () =>
            import('@/systems/heroscaling/ui').then(
                (m) => m.HEROSCALING_MODULE_UI
            ),
    },
    inspiration: {
        rules: () =>
            import('@/systems/inspiration').then((m) => m.INSPIRATION_MODULE),
        ui: () =>
            import('@/systems/inspiration/ui').then(
                (m) => m.INSPIRATION_MODULE_UI
            ),
    },
    lair: {
        rules: () => import('@/systems/lair').then((m) => m.LAIR_MODULE),
        ui: () => import('@/systems/lair/ui').then((m) => m.LAIR_MODULE_UI),
    },
    morale: {
        rules: () => import('@/systems/morale').then((m) => m.MORALE_MODULE),
        ui: () => import('@/systems/morale/ui').then((m) => m.MORALE_MODULE_UI),
        ability: () =>
            import('@/systems/morale/rules/ability-install').then(
                (m) => m.MORALE_ABILITY_MODULE
            ),
    },
    offhand: {
        rules: () => import('@/systems/offhand').then((m) => m.OFFHAND_MODULE),
    },
    opportunity: {
        rules: () =>
            import('@/systems/opportunity').then((m) => m.OPPORTUNITY_MODULE),
        ui: () =>
            import('@/systems/opportunity/ui').then(
                (m) => m.OPPORTUNITY_MODULE_UI
            ),
    },
    retaliation: {
        rules: () =>
            import('@/systems/retaliation').then((m) => m.RETALIATION_MODULE),
        ui: () =>
            import('@/systems/retaliation/ui').then(
                (m) => m.RETALIATION_MODULE_UI
            ),
        ability: () =>
            import('@/systems/retaliation/rules/ability-install').then(
                (m) => m.RETALIATION_ABILITY_MODULE
            ),
    },
    skilltrees: {
        rules: () =>
            import('@/systems/skilltrees').then((m) => m.SKILLTREES_MODULE),
        ui: () =>
            import('@/systems/skilltrees/ui').then(
                (m) => m.SKILLTREES_MODULE_UI
            ),
    },
    wfrp: {
        rules: () => import('@/systems/wfrp').then((m) => m.WFRP_MODULE),
        ui: () => import('@/systems/wfrp/ui').then((m) => m.WFRP_MODULE_UI),
        ability: () =>
            import('@/systems/wfrp/rules/ability-install').then(
                (m) => m.WFRP_ABILITY_MODULE
            ),
    },
    wfrpcareers: {
        rules: () =>
            import('@/systems/wfrpcareers').then((m) => m.WFRPCAREERS_MODULE),
        ui: () =>
            import('@/systems/wfrpcareers/ui').then(
                (m) => m.WFRPCAREERS_MODULE_UI
            ),
    },
    wfrpcorruption: {
        rules: () =>
            import('@/systems/wfrpcorruption').then(
                (m) => m.WFRPCORRUPTION_MODULE
            ),
        ui: () =>
            import('@/systems/wfrpcorruption/ui').then(
                (m) => m.WFRPCORRUPTION_MODULE_UI
            ),
    },
    wfrpcreation: {
        rules: () =>
            import('@/systems/wfrpcreation').then((m) => m.WFRPCREATION_MODULE),
        ui: () =>
            import('@/systems/wfrpcreation/ui').then(
                (m) => m.WFRPCREATION_MODULE_UI
            ),
    },
    wfrpdowntime: {
        rules: () =>
            import('@/systems/wfrpdowntime').then((m) => m.WFRPDOWNTIME_MODULE),
        ui: () =>
            import('@/systems/wfrpdowntime/ui').then(
                (m) => m.WFRPDOWNTIME_MODULE_UI
            ),
    },
    wfrpmagic: {
        rules: () =>
            import('@/systems/wfrpmagic').then((m) => m.WFRPMAGIC_MODULE),
        ui: () =>
            import('@/systems/wfrpmagic/ui').then((m) => m.WFRPMAGIC_MODULE_UI),
    },
    wfrppsychology: {
        rules: () =>
            import('@/systems/wfrppsychology').then(
                (m) => m.WFRPPSYCHOLOGY_MODULE
            ),
        ui: () =>
            import('@/systems/wfrppsychology/ui').then(
                (m) => m.WFRPPSYCHOLOGY_MODULE_UI
            ),
    },
    // </systems:generated>
};

const rulesLoaded: Record<string, ModuleEntry<RuleSystemDefinition>> = {};

const uiLoaded: Record<string, ModuleEntry<SystemUi>> = {};

const abilityLoaded: Record<string, AbilityModule> = {};

const pending = new Map<string, Promise<void>>();

const listeners = new Set<() => void>();

export const isSystemReady = (system: SystemSelection): boolean =>
    isInstalled(system) && isUiInstalled(system);

export function subscribeSystems(listener: () => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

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

const cacheKey = (system: SystemSelection): string => {
    const { base, modules } = composition(system);

    return [base, ...modules].join('+');
};

async function load(system: SystemSelection): Promise<void> {
    const ids = moduleIdsOf(system).filter((id) => Object.hasOwn(LOADERS, id));

    await Promise.all(
        ids.map(async (id) => {
            const { rules, ui, ability } = LOADERS[id];

            const [r, u, a] = await Promise.all([rules(), ui?.(), ability?.()]);

            rulesLoaded[id] = r;

            if (u) uiLoaded[id] = u;

            if (a) abilityLoaded[id] = a;
        })
    );

    installAbilityModules({ ...abilityLoaded });
    installModules({ ...rulesLoaded });
    installUiModules({ ...uiLoaded });
    listeners.forEach((l) => l());
}

/** Idempotent; retries once (a chunk fetch can fail transiently), and a failed load is forgotten so the next call retries */
export function loadSystems(system: SystemSelection): Promise<void> {
    if (isSystemReady(system)) return Promise.resolve();

    const key = cacheKey(system);

    const hit = pending.get(key);

    if (hit) return hit;

    const started = load(system)
        .catch(() => load(system))
        .finally(() => pending.delete(key));

    pending.set(key, started);

    return started;
}

setSystemPreloader(loadSystems);
