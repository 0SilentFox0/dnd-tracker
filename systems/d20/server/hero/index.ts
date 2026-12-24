import { createHero } from './create';
import { demoHeroColumns } from './demo';
import { patchHero } from './patch';
import { loadBuildRefs } from './refs';

import type { SystemHeroServer } from '@/lib/server/systems/types';

export const D20_HERO_SERVER: SystemHeroServer = {
    loadBuildRefs,
    onCreate: createHero,
    onPatch: patchHero,
    demoColumns: demoHeroColumns,
};
