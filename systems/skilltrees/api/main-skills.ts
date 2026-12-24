import { createCampaignCrudApi } from '@/lib/api/systems-kit';
import type { MainSkill, MainSkillFormData } from '@/systems/skilltrees/types';

const mainSkillsApi = createCampaignCrudApi<
    MainSkill,
    MainSkillFormData,
    Partial<MainSkillFormData>,
    { ok: true }
>('/main-skills');

export const getMainSkills = mainSkillsApi.list;
export const createMainSkill = mainSkillsApi.create;
export const updateMainSkill = mainSkillsApi.update;
export const deleteMainSkill = mainSkillsApi.remove;
