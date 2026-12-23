export const worldKeys = {
    maps: (campaignId: string) => ['world-maps', campaignId] as const,
    mapAll: (campaignId: string) => ['world-map', campaignId] as const,
    map: (campaignId: string, mapId: string) =>
        ['world-map', campaignId, mapId] as const,
    viewAll: (campaignId: string) => ['world-view', campaignId] as const,
    /** Every way to look at one map: the viewer's own, through a hero's eyes, the party's. */
    viewsOf: (campaignId: string, mapId: string) =>
        ['world-view', campaignId, mapId] as const,
    view: (campaignId: string, mapId: string, asHeroId?: string) =>
        ['world-view', campaignId, mapId, asHeroId ?? null] as const,
    partyView: (campaignId: string, mapId: string) =>
        ['world-view', campaignId, mapId, 'party'] as const,
    log: (campaignId: string) => ['world-log', campaignId] as const,
    sessions: (campaignId: string) => ['world-sessions', campaignId] as const,
    trailAll: (campaignId: string) => ['world-trail', campaignId] as const,
    trail: (campaignId: string, mapId: string) =>
        ['world-trail', campaignId, mapId] as const,
};

export const enemyPageKeys = {
    detail: (campaignId: string, enemyId: string) =>
        ['world-enemy-page', campaignId, enemyId] as const,
};

export const locationPageKeys = {
    all: (campaignId: string) =>
        ['world-location-page', campaignId] as const,
    detail: (campaignId: string, markerId: string) =>
        ['world-location-page', campaignId, markerId] as const,
};
