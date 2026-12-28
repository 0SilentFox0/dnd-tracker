'use client';

import { useCampaignNav } from './campaign-nav';

import type { HelpArea } from '@/lib/onboarding/types';
import { helpPath, inCampaignHelp } from '@/lib/utils/help/href';

export const useHelpLink = (href: string) =>
    inCampaignHelp(href, useCampaignNav()?.campaignId);

export const useHelpHref = (slug?: string, query?: string, area?: HelpArea) =>
    useHelpLink(helpPath(slug, query, area));
