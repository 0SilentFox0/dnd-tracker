import { readSkillLevels, type SkillLevel } from './level';

import type { AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type {
    SkillKey,
    SystemSkill,
} from '@/lib/utils/rules/systems/skill-keys';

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
    skill: SkillKey;
    ability: AbilityKey;
    mod: number;
    level: SkillLevel;
    bonus: number;
    sources: SkillSource[];
}

export interface SkillLedgerInput {
    skills: readonly SystemSkill[];
    scores: Record<AbilityKey, number>;
    proficiency: number;
    background: readonly SkillKey[];
    classPicked: readonly SkillKey[];
    racePicked: readonly SkillKey[];
    choicePicked?: readonly SkillKey[];
    expertise: readonly SkillKey[];
    manual: unknown;
    halfProficiency: boolean;
}

export function skillLedger(i: SkillLedgerInput): SkillRow[] {
    const manual = readSkillLevels(i.manual);

    return i.skills.map(({ id: skill, ability }) => {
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

export interface SkillLedgerView {
    rows: SkillRow[];
    budget: SkillBudgetRow[];
    proficiency: number;
}

export function skillBudget(i: {
    background: readonly SkillKey[];
    backgroundAllowed: number;
    classPicked: readonly SkillKey[];
    classAllowed: number;
    racePicked: readonly SkillKey[];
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
