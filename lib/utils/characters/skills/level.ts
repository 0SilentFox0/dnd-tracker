import { z } from 'zod';

import { DND_SKILLS, type DndSkill } from '@/lib/constants/skills';

export type SkillLevel = 0 | 0.5 | 1 | 2;

export function skillLevelOf(raw: unknown): SkillLevel | null {
    if (raw === true) return 1;

    if (raw === 0.5 || raw === 1 || raw === 2) return raw;

    return null;
}

export const skillLevelsInput = z
    .record(
        z.string(),
        z.union([z.boolean(), z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)])
    )
    .transform((rec) =>
        Object.fromEntries(
            Object.entries(rec).flatMap(([k, v]) => {
                const level = skillLevelOf(v);

                return level === null ? [] : [[k, level]];
            })
        ) as Record<string, SkillLevel>
    );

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

export const nextManualLevel = (current: unknown): SkillLevel =>
    CYCLE[(CYCLE.indexOf(skillLevelOf(current) ?? 0) + 1) % CYCLE.length];
