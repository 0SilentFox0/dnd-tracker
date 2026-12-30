import {
    isSkillKey,
    SKILL_KEYS,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';

export type SkillLevel = 0 | 0.5 | 1 | 2;

export function skillLevelOf(raw: unknown): SkillLevel | null {
    if (raw === true) return 1;

    if (raw === 0.5 || raw === 1 || raw === 2) return raw;

    return null;
}

export function readSkillLevels(
    raw: unknown
): Partial<Record<SkillKey, SkillLevel>> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};

    const record = raw as Record<string, unknown>;

    const out: Partial<Record<SkillKey, SkillLevel>> = {};

    // listed skills first, in the order of the sheet, then open keys
    for (const skill of new Set([
        ...SKILL_KEYS,
        ...Object.keys(record).filter(isSkillKey),
    ])) {
        const level = skillLevelOf(record[skill]);

        if (level !== null) out[skill] = level;
    }

    return out;
}

export const proficientSkills = (raw: unknown): SkillKey[] =>
    Object.entries(readSkillLevels(raw))
        .filter(([, level]) => level >= 1)
        .map(([skill]) => skill as SkillKey);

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

/** `halved`: the skills of the system that get half proficiency where untrained */
export const effectiveSkillLevels = (
    raw: unknown,
    halved: readonly SkillKey[]
): Partial<Record<SkillKey, SkillLevel>> => {
    const manual = readSkillLevels(raw);

    return {
        ...manual,
        ...Object.fromEntries(halved.map((s) => [s, manual[s] ?? 0.5])),
    };
};
