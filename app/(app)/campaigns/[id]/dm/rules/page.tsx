import { redirect } from 'next/navigation';

import { RulesDashboard } from '@/components/rules/builder/RulesDashboard';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { sectionLocation } from '@/lib/utils/rules/builder/group-view';
import { ALL_SECTIONS } from '@/lib/utils/rules/section-registry';

const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

export default async function DMRulesPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id } = await params;

    await requireCampaignDM(id);

    const query = await searchParams;

    const legacy = first(query.section) ?? first(query.tab);

    if (legacy && (legacy === 'system' || legacy in ALL_SECTIONS)) {
        const { group, subgroup } = sectionLocation(legacy, ALL_SECTIONS);

        redirect(
            `/campaigns/${id}/dm/rules/${group}?section=${encodeURIComponent(subgroup)}`
        );
    }

    return <RulesDashboard />;
}
