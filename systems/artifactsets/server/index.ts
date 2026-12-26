import { completedSetsLoader } from './battle/apply-completed-sets';
import { attachArtifactSetsToSpellContext } from './battle/attach-to-spell-context';
import { artifactSetCharacterContext } from './battle/character-context';
import { artifactSetsResource } from './content/artifact-sets';
import { ARTIFACTSETS_CONTENT } from './content/content-contribution';
import { artifactSetsDemoSeed } from './demo-seed';
import { artifactSetsDmPage } from './dm-page';
import { ARTIFACT_SET_REF, exportArtifactSets } from './shared-content';

import type { SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

export const ARTIFACTSETS_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    contentKinds: {
        'artifact-sets': {
            resource: artifactSetsResource,
            ref: ARTIFACT_SET_REF,
            exportRows: exportArtifactSets,
        },
    },
    content: ARTIFACTSETS_CONTENT,
    demoSeeds: [artifactSetsDemoSeed],
    dmPages: { 'artifact-sets': artifactSetsDmPage },
    participant: {
        characterRefs: [completedSetsLoader],
        prepareContext: [attachArtifactSetsToSpellContext],
        characterContext: [artifactSetCharacterContext],
    },
}));
