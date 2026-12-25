import { deriveCustomConditions } from './adapters/custom-conditions';
import { adaptCompendium } from './adapt';
import { completeSubclassLevel } from './subclass-level';

import type { CompendiumServer } from '@/lib/server/systems/kit/compendium';

export const D20_COMPENDIUM: CompendiumServer = {
    version: '5etools-2',
    adapt: adaptCompendium,
    customConditions: (root) =>
        deriveCustomConditions(root).flatMap((d) => d.rule ?? []),
    complete: completeSubclassLevel,
};
