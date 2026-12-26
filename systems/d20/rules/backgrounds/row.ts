import type { Background } from '@prisma/client';

import { isSkillKey,type SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { readChoices } from '@/systems/d20/rules/choices/definitions/read';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';

export function toBackgroundData(row: Background): BackgroundData {
    return {
        id: row.id,
        name: row.name,
        icon: row.icon,
        description: row.description,
        choices: readChoices(row.choices),
        skillProficiencies: Array.isArray(row.skillProficiencies)
            ? row.skillProficiencies.filter(
                  (v): v is SkillKey => typeof v === 'string' && isSkillKey(v)
              )
            : [],
        toolProficiencies: Array.isArray(row.toolProficiencies)
            ? row.toolProficiencies.filter(
                  (v): v is string => typeof v === 'string'
              )
            : [],
        originFeatId: row.originFeatId,
        equipmentText: row.equipmentText,
    };
}
