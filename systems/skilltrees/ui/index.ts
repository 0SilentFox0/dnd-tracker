import { PersonalSkillField } from './character/PersonalSkillField';
import { MainSkillsPage } from './content/MainSkillsPage';
import { SkillsPage } from './content/SkillsPage';
import { SkillTreesPage } from './content/SkillTreesPage';
import { LevelUpOverlay } from './progression/LevelUpOverlay';
import { SkillTreePanel } from './SkillTreePanel';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { useRaceSkillCount } from '@/systems/skilltrees/hooks';

export const SKILLTREES_MODULE_UI = defineAddon<SystemUi>(() => ({
    forms: { abilityFields: [PersonalSkillField] },
    sheet: { pathPanels: [SkillTreePanel], overlays: [LevelUpOverlay] },
    races: { useSkillCount: useRaceSkillCount },
    dmPages: {
        skills: SkillsPage,
        'skill-trees': SkillTreesPage,
        'main-skills': MainSkillsPage,
    },
}));
