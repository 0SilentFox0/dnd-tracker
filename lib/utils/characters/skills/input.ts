import { z } from 'zod';

import { type SkillLevel, skillLevelOf } from '@/lib/constants/skill-levels';
import { type SkillKey, isSkillKey } from '@/lib/utils/rules/systems/skill-keys';

export const skillLevelsInput = z
    .record(
        z.string(),
        z.union([
            z.boolean(),
            z.literal(0),
            z.literal(0.5),
            z.literal(1),
            z.literal(2),
        ])
    )
    .transform(
        (rec) =>
            Object.fromEntries(
                Object.entries(rec).flatMap(([k, v]) => {
                    const level = skillLevelOf(v);

                    return level === null || !isSkillKey(k) ? [] : [[k, level]];
                })
            ) as Partial<Record<SkillKey, SkillLevel>>
    );
