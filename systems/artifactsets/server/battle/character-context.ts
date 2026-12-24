import { artifactSetContext, loadArtifactSetBattleMaps } from './load-maps';

import type { CharacterContextLoader } from '@/lib/server/systems/types';

export const artifactSetCharacterContext: CharacterContextLoader = {
    load: async ({ artifacts, campaignId }) => {
        const setIds = [
            ...new Set(
                (artifacts as { setId?: string | null }[]).flatMap((a) =>
                    a.setId ? [a.setId] : []
                )
            ),
        ];

        const maps = await loadArtifactSetBattleMaps(campaignId, setIds);

        const holder = { ext: {} };

        artifactSetContext.write(holder, maps);

        return { ext: holder.ext };
    },
};
