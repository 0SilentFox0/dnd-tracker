import { notFound } from 'next/navigation';

import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { systemServerOf } from '@/lib/server/systems/registry';
import { parseRules } from '@/lib/utils/rules/schema';
import { dmSectionsOf } from '@/lib/utils/rules/systems/catalog';

export default async function DMSystemSectionPage({
    params,
}: {
    params: Promise<{ id: string; section: string; rest?: string[] }>;
}) {
    const { id, section, rest = [] } = await params;

    const { campaign } = await requireCampaignDM(id);

    const rules = parseRules(campaign.rules);

    const { system } = rules;

    if (!dmSectionsOf(system).has(section)) notFound();

    const dmPages = systemServerOf(rules).dmPages;

    const resolve =
        dmPages && Object.hasOwn(dmPages, section)
            ? dmPages[section]
            : undefined;

    if (!resolve && rest.length > 0) notFound();

    const page = resolve ? await resolve({ campaignId: id, rest }) : undefined;

    if (page === null) notFound();

    return (
        <SystemDmPage
            campaignId={id}
            section={section}
            system={system}
            canEdit
            view={page?.view}
            data={page?.data}
        />
    );
}
