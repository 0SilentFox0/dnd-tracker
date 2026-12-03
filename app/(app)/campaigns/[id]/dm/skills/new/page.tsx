import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { listSpellOptions } from '@/lib/server/skills/page-loaders';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function NewSkillPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    const spells = await listSpellOptions(id);

    return (
        <SystemDmPage
            campaignId={id}
            section="skills"
            system={parseRules(campaign.rules).system}
            canEdit
            view={{ type: 'new' }}
            data={{ spells, mainSkills: [] }}
        />
    );
}
