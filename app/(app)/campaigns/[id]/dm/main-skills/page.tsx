import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { listMainSkillRows } from '@/lib/server/skills/page-loaders';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function DMMainSkillsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    const mainSkills = await listMainSkillRows(id);

    return (
        <SystemDmPage
            campaignId={id}
            section="main-skills"
            system={parseRules(campaign.rules).system}
            canEdit
            data={mainSkills.map((skill) => ({
                ...skill,
                createdAt: skill.createdAt.toISOString(),
                updatedAt: skill.updatedAt.toISOString(),
            }))}
        />
    );
}
