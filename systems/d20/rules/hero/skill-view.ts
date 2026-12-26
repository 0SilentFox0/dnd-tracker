import type { AbilityKey } from '@/lib/constants/abilities';
import type { Ruleset } from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { halfProficiencyOf } from '@/lib/utils/systems-kit/hero';
import {
    skillBudget,
    skillLedger,
    type SkillLedgerView,
} from '@/lib/utils/systems-kit/hero';
import { readSkillLevels } from '@/lib/utils/systems-kit/hero';
import { classSkillPool } from '@/systems/d20/rules/choices/sources/class-skills';
import { skillPicksBySource } from '@/systems/d20/rules/choices/sources/skill-picks';
import { visitPicks } from '@/systems/d20/rules/choices/walk';
import { resolveClassEntries } from '@/systems/d20/rules/classes/entries';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { WalkRefs } from '@/systems/d20/types/owners';

export interface SkillLedgerViewInput {
    rules: Ruleset;
    level: number;
    scores: Record<AbilityKey, number>;
    state: ChoicesState;
    refs: WalkRefs;
    classMode: boolean;
    manual: unknown;
}

export function skillLedgerView(i: SkillLedgerViewInput): SkillLedgerView {
    const entries = i.state.classes.filter((e) => e.classId);

    const resolved = resolveClassEntries(entries, { ...i.refs.classesById });

    const cls = resolved[0]?.class ?? null;

    const background = i.state.backgroundId
        ? i.refs.backgroundsById?.[i.state.backgroundId]
        : undefined;

    const backgroundSkills: SkillKey[] = background?.skillProficiencies ?? [];

    const picks = skillPicksBySource(
        visitPicks(i.state, i.refs, { level: i.level, classMode: i.classMode })
    );

    const pool = classSkillPool(cls);

    const levels = readSkillLevels(i.manual);

    const manualClass = Object.entries(levels)
        .filter(
            ([skill, level]) =>
                level === 1 &&
                pool.includes(skill as SkillKey) &&
                !backgroundSkills.includes(skill as SkillKey) &&
                !picks.race.includes(skill as SkillKey)
        )
        .map(([skill]) => skill as SkillKey);

    const classPicked = [...new Set([...manualClass, ...picks.class])];

    const manual = Object.fromEntries(
        Object.entries(levels).filter(
            ([s]) => !manualClass.includes(s as SkillKey)
        )
    );

    const { progression, sheet } = ruleSystemOf(i.rules);

    const proficiency = progression.proficiency?.(i.level, i.rules) ?? 0;

    return {
        rows: skillLedger({
            skills: sheet?.skills ?? [],
            scores: i.scores,
            proficiency,
            background: backgroundSkills,
            classPicked,
            racePicked: picks.race,
            choicePicked: picks.choice,
            expertise: picks.expertise,
            manual,
            halfProficiency: halfProficiencyOf(i.rules, resolved),
        }),
        budget: skillBudget({
            background: backgroundSkills,
            backgroundAllowed: backgroundSkills.length,
            classPicked,
            classAllowed: cls?.skillChoices.count ?? 0,
            racePicked: picks.race,
            raceAllowed: picks.raceAllowed,
        }),
        proficiency,
    };
}
