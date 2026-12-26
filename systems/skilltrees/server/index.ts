import { SKILLTREES_CONTENT } from './content/content-contribution';
import { mainSkillsResource } from './content/main-skills';
import { skillsResource } from './content/skills';
import { skillTreeCharacterContext } from './participant/character-context';
import { skillTreeHeroProgress } from './participant/hero-progress';
import { resolveLearnedSpellsAndMastery } from './participant/learned-spells';
import { prepareSkillTreeContext } from './participant/prepare-context';
import { loadSkillEntries } from './participant/skill-entries';
import { MAIN_SKILL_REF, SKILL_REF } from './content-refs-by-name';
import { mainSkillsDmPage, skillsDmPage } from './dm-pages';
import { SKILLTREES_OPERATIONS } from './operations';
import { resetProgress } from './progress-store';
import { renameTreeRace } from './rename-race';

import { prisma } from '@/lib/server/systems/kit';
import type { SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { skillAbilities } from '@/lib/utils/systems-kit/ability-sources';

export const SKILLTREES_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    operations: SKILLTREES_OPERATIONS,
    levelResets: [resetProgress],
    raceRenames: [renameTreeRace],
    heroProgress: [skillTreeHeroProgress],
    content: SKILLTREES_CONTENT,
    dmPages: { skills: skillsDmPage, 'main-skills': mainSkillsDmPage },
    contentKinds: {
        'main-skills': {
            resource: mainSkillsResource,
            ref: MAIN_SKILL_REF,
            exportRows: (query) => prisma.mainSkill.findMany(query),
        },
        skills: {
            resource: skillsResource,
            ref: SKILL_REF,
            exportRows: async (query) =>
                (await prisma.skill.findMany(query)).map((r) => ({
                    ...r,
                    abilities: skillAbilities(r),
                })),
            count: (campaignId) =>
                prisma.skill.count({ where: { campaignId } }),
        },
    },
    routes: {
        character: {
            progression: { GET: { operation: 'progression' } },
            'progression.learn': { POST: { operation: 'progression.learn' } },
            'progression.unlearn': {
                POST: { operation: 'progression.unlearn' },
            },
            'progression.reset': { POST: { operation: 'progression.reset' } },
        },
    },
    participant: {
        learnedSpells: [resolveLearnedSpellsAndMastery],
        skillEntries: [loadSkillEntries],
        prepareContext: [prepareSkillTreeContext],
        characterContext: [skillTreeCharacterContext],
    },
}));
