export const trackKeys = {
    list: (campaignId: string) => ['tracks', campaignId] as const,
};

export const trackPlaylistKeys = {
    list: (campaignId: string) => ['track-playlists', campaignId] as const,
};
