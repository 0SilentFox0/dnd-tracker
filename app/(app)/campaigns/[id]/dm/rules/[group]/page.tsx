import { notFound } from 'next/navigation';

import { RuleGroupPage } from '@/components/rules/builder/RuleGroupPage';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { isRulesGroup } from '@/lib/utils/rules/builder/groups';

export default async function DMRuleGroupPage({
    params,
}: {
    params: Promise<{ id: string; group: string }>;
}) {
    const { id, group } = await params;

    if (!isRulesGroup(group)) notFound();

    await requireCampaignDM(id);

    return <RuleGroupPage group={group} />;
}
