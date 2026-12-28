import { HELP_AREAS, type HelpArea } from '@/lib/onboarding/types';

export const helpPath = (slug?: string, query?: string, area?: HelpArea) => {
    const params = [
        area && `area=${area}`,
        query && `q=${encodeURIComponent(query)}`,
    ]
        .filter(Boolean)
        .join('&');

    return `/help${slug ? `/${slug}` : ''}${params ? `?${params}` : ''}`;
};

export const parseHelpArea = (value: unknown) =>
    HELP_AREAS.find((area) => area === value);

/** Help addresses move under the campaign, any other href stays */
export const inCampaignHelp = (href: string, campaignId?: string) =>
    campaignId && /^\/help([/?#]|$)/.test(href)
        ? `/campaigns/${campaignId}${href}`
        : href;
