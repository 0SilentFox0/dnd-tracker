import {
    readSkillLevels,
    type SkillLevel,
} from '@/lib/constants/characters/skill-levels';
import {
    isSkillKey,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';
import { D20_SKILL_KEYS } from '@/systems/d20/constants/skills';
import { choiceIssue } from '@/systems/d20/rules/choices/validate';
import { grantedSkills, visitPicks } from '@/systems/d20/rules/choices/walk';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';
import type { WalkRefs } from '@/systems/d20/types/owners';
import type { Picks } from '@/types/characters/picks';

type SkillGrant = Pick<GameClassData, 'skillChoices'>;

export const CLASS_SKILLS_PATH = 'skills';

/** A number without a list means any skill. */
export function classSkillPool(
    cls: SkillGrant | null | undefined
): readonly SkillKey[] {
    if (!cls) return [];

    const { count, from } = cls.skillChoices;

    return count > 0 && from.length === 0
        ? D20_SKILL_KEYS
        : from.filter(isSkillKey);
}

/** Skill ids anywhere in picks (nested feat picks included). */
export function skillIdsInPicks(picks: Picks | undefined): SkillKey[] {
    return Object.values(picks ?? {}).flatMap((list) =>
        list.flatMap((p) => [
            ...(isSkillKey(p.id) ? [p.id] : []),
            ...skillIdsInPicks(p.picks),
        ])
    );
}

/** Only proficiency flags on the class skill list count against `skillChoices.count`; other manual levels are free. */
export function classSkillIssues(input: {
    skills: unknown;
    cls: Pick<GameClassData, 'skillChoices'>;
    otherSources: readonly SkillKey[];
}): ChoiceIssue[] {
    const { count, from } = input.cls.skillChoices;

    if (count <= 0 || from.length === 0) return [];

    const other = new Set<string>(input.otherSources);

    const own = Object.entries(readSkillLevels(input.skills)).filter(
        ([skill, level]) =>
            level === 1 && !other.has(skill) && from.includes(skill as SkillKey)
    );

    return own.length > count
        ? [
              choiceIssue(
                  CLASS_SKILLS_PATH,
                  'CHOICE_COUNT',
                  `${own.length}/${count}`
              ),
          ]
        : [];
}

export interface ClassSkillChoice {
    options: SkillKey[];
    picked: SkillKey[];
    target: number;
}

/** What a new hero picks from the class list; a skill the background, race or a feat already gives is not offered again. */
export function classSkillChoice(
    state: ChoicesState,
    refs: WalkRefs,
    picked: readonly SkillKey[] = []
): ClassSkillChoice {
    const cls = refs.classesById[state.classes[0]?.classId];

    const visits = visitPicks(state, refs, { level: 1, classMode: true });

    const given = new Set(grantedSkills(state, refs, visits));

    const options = classSkillPool(cls).filter((s) => !given.has(s));

    const target = Math.min(cls?.skillChoices.count ?? 0, options.length);

    return {
        options,
        picked: [...new Set(picked)]
            .filter((s) => options.includes(s))
            .slice(0, target),
        target,
    };
}

export function pickedSkillIssues(
    { options, target }: Pick<ClassSkillChoice, 'options' | 'target'>,
    sent: readonly SkillKey[] = []
): ChoiceIssue[] {
    const foreign = sent.find((s) => !options.includes(s));

    if (foreign)
        return [choiceIssue(CLASS_SKILLS_PATH, 'SKILL_NOT_ALLOWED', foreign)];

    const count = new Set(sent).size;

    if (count === target) return [];

    return [
        choiceIssue(
            CLASS_SKILLS_PATH,
            count > target ? 'CHOICE_COUNT' : 'CHOICE_INCOMPLETE',
            `${count}/${target}`
        ),
    ];
}

/** The player's picks among stored levels: a level-1 class skill above the count came from the DM. */
export function storedClassSkills(
    stored: unknown,
    cls: SkillGrant | undefined
): SkillKey[] {
    if (!cls) return [];

    const levels = readSkillLevels(stored);

    return classSkillPool(cls)
        .filter((s) => levels[s] === 1)
        .slice(0, cls.skillChoices.count);
}

/** Swaps the player's picks and keeps every other stored level. */
export function withClassSkills(
    stored: unknown,
    cls: SkillGrant | undefined,
    picked: readonly SkillKey[]
): Partial<Record<SkillKey, SkillLevel>> {
    const levels = readSkillLevels(stored);

    for (const s of storedClassSkills(stored, cls)) delete levels[s];

    for (const s of picked) levels[s] = levels[s] === 2 ? 2 : 1;

    return levels;
}
