import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readSkills } from '@/lib/server/skills/read-skills';
import { readOkJson } from '@/lib/utils/api/read-json';
import { parseRules } from '@/lib/utils/rules/schema';
import type { Skill } from '@/systems/skilltrees/types';
import { skillKeys } from '@/systems/skilltrees/hooks';

export default async function DMSkillsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignMember(id);

    const skills = await readOkJson<Skill[]>(
        await readSkills({ id, accessChecked: true })
    );

    return (
        <PrefetchedQuery queryKey={skillKeys.list(id)} data={skills}>
            <SystemDmPage
                campaignId={id}
                section="skills"
                system={parseRules(campaign.rules).system}
            />
        </PrefetchedQuery>
    );
}
