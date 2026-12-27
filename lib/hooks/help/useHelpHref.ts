'use client';

import { useCampaignNav } from './campaign-nav';

import { helpPath, inCampaignHelp } from '@/lib/utils/help/href';

export const useHelpLink = (href: string) =>
    inCampaignHelp(href, useCampaignNav()?.campaignId);

export const useHelpHref = (slug?: string, query?: string) =>
    useHelpLink(helpPath(slug, query));
