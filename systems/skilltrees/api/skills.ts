import {
    ApiError,
    campaignDelete,
    campaignGet,
    campaignPost,
    createCampaignCrudApi,
} from '@/lib/api/systems-kit';
import type {
    GroupedSkillPayload,
    PersonalSkillOption,
    Skill,
    SkillUpdatePayload,
} from '@/systems/skilltrees/types';

const skillsApi = createCampaignCrudApi<
    Skill,
    GroupedSkillPayload,
    SkillUpdatePayload,
    { ok: true }
>('/skills', { listCache: 'no-store', getCache: 'no-store' });

export const getSkills = skillsApi.list;

export const getSkillsByMainSkill = (campaignId: string, mainSkillId: string) =>
    campaignGet<PersonalSkillOption[]>(
        campaignId,
        `/skills?mainSkillId=${encodeURIComponent(mainSkillId)}`,
        { cache: 'no-store' }
    );
export const createSkill = skillsApi.create;
export const updateSkill = skillsApi.update;

export async function getSkill(
    campaignId: string,
    skillId: string
): Promise<Skill> {
    try {
        return await skillsApi.get(campaignId, skillId);
    } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
            throw new Error('Skill not found');
        }

        throw err;
    }
}

export async function deleteSkill(
    campaignId: string,
    skillId: string
): Promise<{ ok: true }> {
    return campaignDelete<{ ok: true }>(campaignId, `/skills/${skillId}`);
}

export async function duplicateSkill(
    campaignId: string,
    skillId: string
): Promise<Skill> {
    return campaignPost<Skill>(campaignId, `/skills/${skillId}/duplicate`, {});
}

export async function deleteAllSkills(
    campaignId: string
): Promise<{ ok: true; deleted: number }> {
    return campaignDelete<{ ok: true; deleted: number }>(campaignId, '/skills');
}
