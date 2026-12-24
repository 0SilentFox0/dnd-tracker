import { notFound } from 'next/navigation';

import { systemServerOf } from './registry';

import 'server-only';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { parseRules } from '@/lib/utils/rules/schema';
import { dmSectionsOf } from '@/lib/utils/rules/systems/catalog';

/** A DM page owned by a module; 404 unless the campaign's composition declares the section or resolves it */
export async function loadSystemDmPage(
    campaignId: string,
    section: string,
    rest: string[]
) {
    const { campaign } = await requireCampaignDM(campaignId);

    const rules = parseRules(campaign.rules);

    const { system } = rules;

    const dmPages = systemServerOf(rules).dmPages ?? {};

    const resolve = Object.hasOwn(dmPages, section)
        ? dmPages[section]
        : undefined;

    if (!resolve && (rest.length > 0 || !dmSectionsOf(system).has(section)))
        notFound();

    const page = resolve ? await resolve({ campaignId, rest }) : undefined;

    if (page === null) notFound();

    return { system, view: page?.view, data: page?.data };
}
