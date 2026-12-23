export const spellKeys = {
    list: (campaignId: string) => ['spells', campaignId] as const,
    refs: (campaignId: string) => ['spells', campaignId, 'refs'] as const,
    byIdsAll: (campaignId: string) =>
        ['spells', campaignId, 'by-ids'] as const,
    byIds: (campaignId: string, idsKey: string) =>
        [...spellKeys.byIdsAll(campaignId), idsKey] as const,
    detail: (campaignId: string, spellId: string) =>
        ['spell', campaignId, spellId] as const,
    // own root, so spell detail invalidation does not refetch the profile
    profile: (campaignId: string, spellId: string) =>
        ['spell-profile', campaignId, spellId] as const,
    groups: (campaignId: string) => ['spell-groups', campaignId] as const,
};
