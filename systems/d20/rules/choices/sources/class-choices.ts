import { CLASS_NAMES_UK } from '@/lib/constants/import-aliases/class-names-uk';
import { capitalize } from '@/lib/utils/common/format/text';
import {
    isSkillKey,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';
import { D20_SKILL_KEYS } from '@/systems/d20/constants/skills';
import { featureChoices } from '@/systems/d20/rules/choices/rows';
import type { Choice, ChoiceOption } from '@/systems/d20/types/choices';
import type { GameClassData, Subclass } from '@/systems/d20/types/classes';

export const MULTICLASS_SKILLS_ID = 'multiclass-skills';

/** SRD multiclass skill grant as a level-1 skill choice (only when the class is taken after the first). */
const multiclassSkillDefs = (cls: GameClassData): Choice[] => {
    const grant = cls.multiclassProficiencies?.skills;

    if (!grant || grant.count <= 0) return [];

    const skills: SkillKey[] = grant.from.filter(isSkillKey);

    return [
        {
            id: MULTICLASS_SKILLS_ID,
            label: 'choices.picker.multiclassSkills',
            level: 1,
            count: grant.count,
            kind: 'skill',
            skills: skills.length > 0 ? skills : [...D20_SKILL_KEYS],
        },
    ];
};

/** Fighting styles built into a class that teach cantrips of another list: class rows only say so in the text */
const STYLE_CANTRIPS: Partial<Record<string, keyof typeof CLASS_NAMES_UK>> = {
    'blessed-warrior': 'cleric',
    'druidic-warrior': 'druid',
};

/** spells name their lists in the language of the campaign, which a class row does not tell */
const listNames = (cls: keyof typeof CLASS_NAMES_UK) =>
    [cls, ...CLASS_NAMES_UK[cls]].map(capitalize);

const withStyleCantrips = (option: ChoiceOption): ChoiceOption => {
    const cls = STYLE_CANTRIPS[option.id];

    return cls
        ? {
              ...option,
              choices: [
                  {
                      id: 'cantrips',
                      label: option.name,
                      level: 1,
                      count: 2,
                      kind: 'spell',
                      spells: {
                          lists: listNames(cls),
                          minLevel: 0,
                          maxLevel: 0,
                      },
                  },
              ],
          }
        : option;
};

const withStyleChoices = (choice: Choice): Choice =>
    choice.featTypes?.includes('fightingStyle') && choice.options
        ? { ...choice, options: choice.options.map(withStyleCantrips) }
        : choice;

export const classChoiceDefs = (
    cls: GameClassData,
    subclass: Subclass | null,
    multiclass = false
): Choice[] => [
    ...(multiclass ? multiclassSkillDefs(cls) : []),
    ...[...cls.features, ...(subclass?.features ?? [])]
        .flatMap(featureChoices)
        .map(withStyleChoices),
];

export const levelUpChoiceDefs = (
    cls: GameClassData,
    subclass: Subclass | null,
    nextLevel: number,
    multiclass = false
): Choice[] =>
    classChoiceDefs(cls, subclass, multiclass).filter(
        (c) =>
            c.level === nextLevel ||
            (c.level < nextLevel && typeof c.count !== 'number')
    );
