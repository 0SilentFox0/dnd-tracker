
export * from './canon-tracks';

import { parseSkillAdvanceKey, skillDef } from '@/systems/wfrp/rules/public';

/** Advanced skills (and non-basic specialisations) of the catalog; unknown keys count as advanced */
export function isAdvancedSkill(advanceKey: string): boolean {
    const { key, spec } = parseSkillAdvanceKey(advanceKey);

    const def = skillDef(key);

    if (!def) return true;

    if (def.basicSpecs) return !spec || !def.basicSpecs.includes(spec);

    return def.kind === 'advanced';
}
