export const sessionKeys = {
    all: (campaignId: string) => ['sessions', campaignId] as const,
    active: (campaignId: string) =>
        [...sessionKeys.all(campaignId), 'active'] as const,
    detail: (campaignId: string, sessionId: string) =>
        [...sessionKeys.all(campaignId), 'detail', sessionId] as const,
};
