import type { AbilitySourceHook } from '@/lib/utils/systems-kit/ability-sources';
import { resolveAbilities } from '@/lib/utils/systems-kit/ability-sources';
import { ownerAbilities } from '@/lib/utils/systems-kit/ability-sources';

export const ARTIFACTSETS_ABILITY_SOURCES: readonly AbilitySourceHook[] = [
    {
        types: ['artifactSet'],
        at: 'afterArtifacts',
        collect: ({ completedSets }) =>
            completedSets.flatMap((s) =>
                resolveAbilities(
                    {
                        type: 'artifactSet',
                        id: s.id,
                        name: s.name,
                        icon: s.icon ?? null,
                    },
                    ownerAbilities(s)
                )
            ),
    },
];
