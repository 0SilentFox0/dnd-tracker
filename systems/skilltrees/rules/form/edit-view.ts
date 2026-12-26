import type { Skill } from '@/systems/skilltrees/types';

type StoredSkill = Pick<
    Skill,
    | 'name'
    | 'description'
    | 'icon'
    | 'abilities'
    | 'spellId'
    | 'spellGroupId'
    | 'grantedSpellId'
    | 'mainSkillId'
>;

/** A stored skill in the groups an edit sends; the editor and the server compare this shape */
export const skillEditView = (skill: StoredSkill) => ({
    basicInfo: {
        name: skill.name,
        description: skill.description,
        icon: skill.icon,
    },
    abilities: skill.abilities,
    spellData: {
        spellId: skill.spellId,
        spellGroupId: skill.spellGroupId,
        grantedSpellId: skill.grantedSpellId,
    },
    mainSkillData: { mainSkillId: skill.mainSkillId },
});
