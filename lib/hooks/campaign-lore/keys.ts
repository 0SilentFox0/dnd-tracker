export const campaignLoreKeys = {
    detail: (campaignId: string) => ['campaign-lore', campaignId] as const,
    save: (campaignId: string) =>
        ['campaign-lore-save', campaignId] as const,
};
