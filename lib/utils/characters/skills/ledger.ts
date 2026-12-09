import { readSkillLevels, type SkillLevel } from './level';

import type { AbilityKey } from '@/lib/constants/abilities';
import {
    DND_SKILL_META,
    DND_SKILLS,
    type DndSkill,
} from '@/lib/constants/skills';
import { getAbilityModifier } from '@/lib/utils/common/calculations';

export type SkillSourceKind =
    | 'background'
    | 'class'
    | 'race'
    | 'choice'
    | 'manual'
    | 'half';

export interface SkillSource {
    kind: SkillSourceKind;
    label?: string;
}

export interface SkillRow {
    skill: DndSkill;
    ability: AbilityKey;
    mod: number;
    level: SkillLevel;
    bonus: number;
    sources: SkillSource[];
}

export interface SkillLedgerInput {
    scores: Record<AbilityKey, number>;
    proficiency: number;
    background: readonly DndSkill[];
    classPicked: readonly DndSkill[];
    racePicked: readonly DndSkill[];
    choicePicked?: readonly DndSkill[];
    expertise: readonly DndSkill[];
    manual: unknown;
    halfProficiency: boolean;
}

export function skillLedger(i: SkillLedgerInput): SkillRow[] {
    const manual = readSkillLevels(i.manual);

    return DND_SKILLS.map((skill) => {
        const ability = DND_SKILL_META[skill].ability;

        const mod = getAbilityModifier(i.scores[ability]);

        const sources: SkillSource[] = [];

        if (i.background.includes(skill)) sources.push({ kind: 'background' });

        if (i.classPicked.includes(skill)) sources.push({ kind: 'class' });

        if (i.racePicked.includes(skill)) sources.push({ kind: 'race' });

        if (i.choicePicked?.includes(skill)) sources.push({ kind: 'choice' });

        const manualLevel = manual[skill] ?? 0;

        const proficient = sources.length > 0 || manualLevel >= 1;

        const expert = proficient && i.expertise.includes(skill);

        if (expert && !sources.some((s) => s.kind === 'choice'))
            sources.push({ kind: 'choice' });

        const derivedLevel = Math.max(
            sources.length > 0 ? 1 : 0,
            expert ? 2 : 0
        );

        if (manualLevel > derivedLevel) sources.push({ kind: 'manual' });

        const level = Math.max(
            sources.some((s) => s.kind !== 'manual') ? 1 : 0,
            expert ? 2 : 0,
            manualLevel,
            i.halfProficiency ? 0.5 : 0
        ) as SkillLevel;

        if (i.halfProficiency && level === 0.5 && manualLevel !== 0.5) {
            sources.push({ kind: 'half' });
        }

        return {
            skill,
            ability,
            mod,
            level,
            bonus: mod + Math.floor(i.proficiency * level),
            sources,
        };
    });
}

export interface SkillBudgetRow {
    source: 'background' | 'class' | 'race';
    picked: number;
    allowed: number;
}

export function skillBudget(i: {
    background: readonly DndSkill[];
    backgroundAllowed: number;
    classPicked: readonly DndSkill[];
    classAllowed: number;
    racePicked: readonly DndSkill[];
    raceAllowed: number;
}): SkillBudgetRow[] {
    const rows: SkillBudgetRow[] = [
        {
            source: 'background',
            picked: i.background.length,
            allowed: i.backgroundAllowed,
        },
        {
            source: 'class',
            picked: i.classPicked.length,
            allowed: i.classAllowed,
        },
        {
            source: 'race',
            picked: i.racePicked.length,
            allowed: i.raceAllowed,
        },
    ];

    return rows.filter((r) => r.allowed > 0);
}
