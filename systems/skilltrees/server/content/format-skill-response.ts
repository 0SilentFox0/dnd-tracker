import { withAbilityIssues } from '@/lib/utils/abilities/read';
import {
    skillRowFields,
    type SkillRowForResponse,
} from '@/systems/skilltrees/server/content/format-skills-response';

export function formatSkillResponse(skill: SkillRowForResponse) {
    return withAbilityIssues('skill', skill, skillRowFields(skill));
}
