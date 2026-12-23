export const artifactKeys = {
    list: (campaignId: string) => ['artifacts', campaignId] as const,
    refs: (campaignId: string) => ['artifacts', campaignId, 'refs'] as const,
};
