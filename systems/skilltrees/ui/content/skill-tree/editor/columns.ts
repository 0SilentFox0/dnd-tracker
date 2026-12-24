import type { useTranslations } from 'next-intl';

import type { BRANCH_LEVELS } from '@/systems/skilltrees/rules/tree';

type SkillTreeT = ReturnType<typeof useTranslations<'skillTree'>>;

export const EDITOR_COLUMNS: Array<{
    circle: 'outer' | 'middle' | 'inner';
    index: number;
}> = [
    { circle: 'outer', index: 0 },
    { circle: 'outer', index: 1 },
    { circle: 'outer', index: 2 },
    { circle: 'middle', index: 0 },
    { circle: 'middle', index: 1 },
    { circle: 'inner', index: 0 },
];

export const tier = (t: SkillTreeT, level: (typeof BRANCH_LEVELS)[number]) =>
    t(`tiers.${level}`);

export const columnTitle = (
    t: SkillTreeT,
    c: (typeof EDITOR_COLUMNS)[number]
) => t(`editor.columns.${c.circle}`, { n: c.index + 1 });
