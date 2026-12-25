import type {
    GroupedSkillPayload,
    MainSkill,
    MainSkillFormData,
    SkillFormValues,
} from '@/systems/skilltrees/types';

export function buildSkillFormPayload(
    values: SkillFormValues
): GroupedSkillPayload {
    const {
        name,
        description,
        icon,
        abilities,
        spellId,
        spellGroupId,
        grantedSpellId,
        mainSkillId,
    } = values;

    return {
        basicInfo: {
            name: name.trim(),
            description: description.trim(),
            icon: icon.trim() || null,
        },
        abilities,
        spellData: {
            spellId: spellId || null,
            spellGroupId: spellGroupId || null,
            grantedSpellId: grantedSpellId || null,
        },
        mainSkillData: {
            mainSkillId: mainSkillId || null,
        },
    };
}

export const mainSkillFormValues = (skill: MainSkill): MainSkillFormData => ({
    name: skill.name,
    color: skill.color,
    icon: skill.icon || '',
    isEnableInSkillTree: skill.isEnableInSkillTree ?? false,
    spellGroupId: skill.spellGroupId ?? null,
    role: (skill.role as MainSkillFormData['role']) ?? null,
});

export const buildMainSkillPayload = (
    values: MainSkillFormData
): MainSkillFormData => ({
    ...values,
    name: values.name.trim(),
    icon: values.icon?.trim() || null,
});
