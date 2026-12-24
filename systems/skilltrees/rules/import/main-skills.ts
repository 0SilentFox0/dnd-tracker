import { MAIN_SKILL_ROLES } from '@/systems/skilltrees/constants/main-skills';
import { defineSpec, nameField, textField } from '@/lib/utils/battle/kit';
export const MAIN_SKILLS_IMPORT = defineSpec({
    kind: 'main-skills',
    fields: [
        nameField(),
        { key: 'color', type: 'string', required: true },
        textField('icon'),
        { key: 'isEnableInSkillTree', type: 'bool' },
        { key: 'spellGroupId', type: 'ref', ref: 'spell-groups' },
        { key: 'role', type: 'enum', enumValues: MAIN_SKILL_ROLES },
    ],
});
