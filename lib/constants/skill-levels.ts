import { DND_SKILLS, type DndSkill } from '@/lib/constants/skills';

export type SkillLevel = 0 | 0.5 | 1 | 2;

export function skillLevelOf(raw: unknown): SkillLevel | null {
    if (raw === true) return 1;

    if (raw === 0.5 || raw === 1 || raw === 2) return raw;

    return null;
}

export function readSkillLevels(
    raw: unknown
): Partial<Record<DndSkill, SkillLevel>> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};

    const record = raw as Record<string, unknown>;

    const out: Partial<Record<DndSkill, SkillLevel>> = {};

    for (const skill of DND_SKILLS) {
        const level = skillLevelOf(record[skill]);

        if (level !== null) out[skill] = level;
    }

    return out;
}

export const proficientSkills = (raw: unknown): DndSkill[] =>
    Object.entries(readSkillLevels(raw))
        .filter(([, level]) => level >= 1)
        .map(([skill]) => skill as DndSkill);

const CYCLE: readonly SkillLevel[] = [0, 0.5, 1, 2];

/** Hero creation: half proficiency comes from class features, never by hand */
export const CREATION_SKILL_LEVELS: readonly SkillLevel[] = [0, 1, 2];

export const nextManualLevel = (
    current: unknown,
    shown = 0,
    levels = CYCLE
): SkillLevel => {
    const base = Math.max(skillLevelOf(current) ?? 0, shown);

    return levels.find((l) => l > base) ?? 0;
};

export const effectiveSkillLevels = (
    raw: unknown,
    half: boolean
): Partial<Record<DndSkill, SkillLevel>> => {
    const manual = readSkillLevels(raw);

    return half
        ? Object.fromEntries(DND_SKILLS.map((s) => [s, manual[s] ?? 0.5]))
        : manual;
};
