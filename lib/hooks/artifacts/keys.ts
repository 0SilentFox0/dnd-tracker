export const artifactKeys = {
    list: (campaignId: string) => ['artifacts', campaignId] as const,
    rows: (campaignId: string) => ['artifacts', campaignId, 'rows'] as const,
    refs: (campaignId: string) => ['artifacts', campaignId, 'refs'] as const,
};
