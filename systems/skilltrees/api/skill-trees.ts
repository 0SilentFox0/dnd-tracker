import { campaignGet, campaignPatch } from '@/lib/api/systems-kit';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import type { SkillTreeRow } from '@/systems/skilltrees/types';

export async function updateSkillTree(params: {
    campaignId: string;
    treeId: string;
    race: string;
    skills: RawTree;
    expected?: string;
}): Promise<{ id: string; race: string; skills: RawTree }> {
    return campaignPatch(params.campaignId, `/skill-trees/${params.treeId}`, {
        race: params.race,
        skills: params.skills,
        expected: params.expected,
    });
}

export async function getSkillTrees(
    campaignId: string
): Promise<SkillTreeRow[]> {
    return campaignGet<SkillTreeRow[]>(campaignId, '/skill-trees');
}
