export const spellKeys = {
    list: (campaignId: string) => ['spells', campaignId] as const,
    rows: (campaignId: string) => ['spells', campaignId, 'rows'] as const,
    refs: (campaignId: string) => ['spells', campaignId, 'refs'] as const,
    byIdsAll: (campaignId: string) =>
        ['spells', campaignId, 'by-ids'] as const,
    byIds: (campaignId: string, idsKey: string) =>
        [...spellKeys.byIdsAll(campaignId), idsKey] as const,
    details: (campaignId: string) => ['spell', campaignId] as const,
    detail: (campaignId: string, spellId: string) =>
        ['spell', campaignId, spellId] as const,
    // own root, so spell detail invalidation does not refetch the profile
    profile: (campaignId: string, spellId: string) =>
        ['spell-profile', campaignId, spellId] as const,
    groups: (campaignId: string) => ['spell-groups', campaignId] as const,
};

/** Writes put their answers into the lists, so an older answer must not come after a newer one */
export const spellWriteScope = (campaignId: string) => ({
    id: `spells:${campaignId}`,
});
