import { z } from 'zod';

import { type SkillLevel, skillLevelOf } from '@/lib/constants/characters/skill-levels';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { isSkillKey,type SkillKey } from '@/lib/utils/rules/systems/skill-keys';

export const skillLevelsInput = boundedRecord(
    z.union([
        z.boolean(),
        z.literal(0),
        z.literal(0.5),
        z.literal(1),
        z.literal(2),
    ]),
    LIST_LIMITS.keys,
    200
).transform(
        (rec) =>
            Object.fromEntries(
                Object.entries(rec).flatMap(([k, v]) => {
                    const level = skillLevelOf(v);

                    return level === null || !isSkillKey(k) ? [] : [[k, level]];
                })
            ) as Partial<Record<SkillKey, SkillLevel>>
    );
