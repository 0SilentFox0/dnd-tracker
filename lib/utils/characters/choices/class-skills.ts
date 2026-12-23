import { readSkillLevels, type SkillLevel } from '@/lib/constants/skill-levels';
import { type DndSkill, isDndSkill } from '@/lib/constants/skills';
import { choiceIssue } from '@/lib/utils/characters/choices/validate';
import {
    skillPicksOf,
    visitPicks,
    type WalkRefs,
} from '@/lib/utils/characters/choices/walk';
import type { ChoiceIssue, ChoicesState, Picks } from '@/types/choices';
import type { GameClassData } from '@/types/classes';

type SkillGrant = Pick<GameClassData, 'skillChoices'>;

export const CLASS_SKILLS_PATH = 'skills';

/** Skill ids anywhere in picks (nested feat picks included). */
export function skillIdsInPicks(picks: Picks | undefined): DndSkill[] {
    return Object.values(picks ?? {}).flatMap((list) =>
        list.flatMap((p) => [
            ...(isDndSkill(p.id) ? [p.id] : []),
            ...skillIdsInPicks(p.picks),
        ])
    );
}

/** Only proficiency flags on the class skill list count against `skillChoices.count`; other manual levels are free. */
export function classSkillIssues(input: {
    skills: unknown;
    cls: Pick<GameClassData, 'skillChoices'>;
    otherSources: readonly DndSkill[];
}): ChoiceIssue[] {
    const { count, from } = input.cls.skillChoices;

    if (count <= 0 || from.length === 0) return [];

    const other = new Set<string>(input.otherSources);

    const own = Object.entries(readSkillLevels(input.skills)).filter(
        ([skill, level]) =>
            level === 1 && !other.has(skill) && from.includes(skill as DndSkill)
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
    options: DndSkill[];
    picked: DndSkill[];
    target: number;
}

/** What a new hero picks from the class list; a skill the background, race or a feat already gives is not offered again. */
export function classSkillChoice(
    state: ChoicesState,
    refs: WalkRefs,
    picked: readonly DndSkill[] = []
): ClassSkillChoice {
    const { count, from } = refs.classesById[state.classes[0]?.classId]
        ?.skillChoices ?? { count: 0, from: [] };

    const background = state.backgroundId
        ? refs.backgroundsById?.[state.backgroundId]
        : undefined;

    const visits = visitPicks(state, refs, { level: 1, classMode: true });

    const given = new Set([
        ...(background?.skillProficiencies ?? []),
        ...skillPicksOf(visits, 'skill'),
    ]);

    const options = from.filter(isDndSkill).filter((s) => !given.has(s));

    const target = Math.min(count, options.length);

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
    sent: readonly DndSkill[] = []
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
): DndSkill[] {
    if (!cls) return [];

    const levels = readSkillLevels(stored);

    const { count, from } = cls.skillChoices;

    return from
        .filter(isDndSkill)
        .filter((s) => levels[s] === 1)
        .slice(0, count);
}

/** Swaps the player's picks and keeps every other stored level. */
export function withClassSkills(
    stored: unknown,
    cls: SkillGrant | undefined,
    picked: readonly DndSkill[]
): Partial<Record<DndSkill, SkillLevel>> {
    const old = storedClassSkills(stored, cls);

    const kept: Partial<Record<DndSkill, SkillLevel>> = Object.fromEntries(
        Object.entries(readSkillLevels(stored)).filter(
            ([s]) => !old.includes(s as DndSkill)
        )
    );

    return {
        ...kept,
        ...Object.fromEntries(
            picked.map((s) => [s, kept[s] === 2 ? 2 : 1] as const)
        ),
    };
}
