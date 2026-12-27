export const helpPath = (slug?: string, query?: string) =>
    `/help${slug ? `/${slug}` : ''}${query ? `?q=${encodeURIComponent(query)}` : ''}`;

/** Help addresses move under the campaign, any other href stays */
export const inCampaignHelp = (href: string, campaignId?: string) =>
    campaignId && /^\/help([/?#]|$)/.test(href)
        ? `/campaigns/${campaignId}${href}`
        : href;
