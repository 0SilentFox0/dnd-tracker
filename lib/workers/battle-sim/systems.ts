import {
    type AbilityModule,
    installAbilityModules,
} from '@/lib/utils/abilities/registry/install';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { moduleIdsOf } from '@/lib/utils/rules/systems/composition/module-ids';
import type { ModuleEntry } from '@/lib/utils/rules/systems/composition/resolve';
import { installModules } from '@/lib/utils/rules/systems/lookup';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

interface Loader {
    rules: () => Promise<ModuleEntry<RuleSystemDefinition>>;
    ability?: () => Promise<AbilityModule>;
}

const LOADERS: Record<string, Loader> = {
    // <systems:generated>
    artifactsets: {
        rules: () =>
            import('@/systems/artifactsets').then((m) => m.ARTIFACTSETS_MODULE),
    },
    d20: {
        rules: () => import('@/systems/d20').then((m) => m.D20_MODULE),
        ability: () =>
            import('@/systems/d20/rules/ability-install').then(
                (m) => m.D20_ABILITY_MODULE
            ),
    },
    deathsaves: {
        rules: () =>
            import('@/systems/deathsaves').then((m) => m.DEATHSAVES_MODULE),
        ability: () =>
            import('@/systems/deathsaves/rules/ability-install').then(
                (m) => m.DEATHSAVES_ABILITY_MODULE
            ),
    },
    heroscaling: {
        rules: () =>
            import('@/systems/heroscaling').then((m) => m.HEROSCALING_MODULE),
    },
    inspiration: {
        rules: () =>
            import('@/systems/inspiration').then((m) => m.INSPIRATION_MODULE),
    },
    lair: { rules: () => import('@/systems/lair').then((m) => m.LAIR_MODULE) },
    offhand: {
        rules: () => import('@/systems/offhand').then((m) => m.OFFHAND_MODULE),
    },
    skilltrees: {
        rules: () =>
            import('@/systems/skilltrees').then((m) => m.SKILLTREES_MODULE),
    },
    wfrp: {
        rules: () => import('@/systems/wfrp').then((m) => m.WFRP_MODULE),
        ability: () =>
            import('@/systems/wfrp/rules/ability-install').then(
                (m) => m.WFRP_ABILITY_MODULE
            ),
    },
    wfrpcareers: {
        rules: () =>
            import('@/systems/wfrpcareers').then((m) => m.WFRPCAREERS_MODULE),
    },
    wfrpcorruption: {
        rules: () =>
            import('@/systems/wfrpcorruption').then(
                (m) => m.WFRPCORRUPTION_MODULE
            ),
    },
    wfrpcreation: {
        rules: () =>
            import('@/systems/wfrpcreation').then((m) => m.WFRPCREATION_MODULE),
    },
    wfrpdowntime: {
        rules: () =>
            import('@/systems/wfrpdowntime').then((m) => m.WFRPDOWNTIME_MODULE),
    },
    wfrpmagic: {
        rules: () =>
            import('@/systems/wfrpmagic').then((m) => m.WFRPMAGIC_MODULE),
    },
    wfrppsychology: {
        rules: () =>
            import('@/systems/wfrppsychology').then(
                (m) => m.WFRPPSYCHOLOGY_MODULE
            ),
    },
    // </systems:generated>
};

/** The rules of the systems a run plays, without their UI */
export async function installSimSystems(systems: SystemSelection[]) {
    const ids = [...new Set(systems.flatMap(moduleIdsOf))].filter((id) =>
        Object.hasOwn(LOADERS, id)
    );

    await Promise.all(
        ids.map(async (id) => {
            const { rules, ability } = LOADERS[id];

            const [r, a] = await Promise.all([rules(), ability?.()]);

            installModules({ [id]: r });

            if (a) installAbilityModules({ [id]: a });
        })
    );
}
