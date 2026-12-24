import {
    skillBudget,
    type SkillBudgetRow,
    skillLedger,
    type SkillRow,
} from './ledger';
import { readSkillLevels } from './level';
import { skillPicksBySource } from './picked';

import type { AbilityKey } from '@/lib/constants/abilities';
import { classSkillPool } from '@/lib/utils/characters/choices/class-skills';
import { visitPicks } from '@/lib/utils/characters/choices/walk';
import type { WalkRefs } from '@/lib/utils/characters/choices/owners';
import { halfProficiencyOf } from '@/lib/utils/characters/skills/half';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { resolveClassEntries } from '@/lib/utils/spells/class-slots';
import type { ChoicesState } from '@/types/choices';

export interface SkillLedgerView {
    rows: SkillRow[];
    budget: SkillBudgetRow[];
    proficiency: number;
}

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
