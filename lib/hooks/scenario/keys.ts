export const scenarioKeys = {
    list: (campaignId: string) => ['scenario-pages', campaignId] as const,
    page: (campaignId: string, pageId: string) =>
        ['scenario-page', campaignId, pageId] as const,
    versions: (campaignId: string, pageId: string) =>
        ['scenario-versions', campaignId, pageId] as const,
    mentions: (campaignId: string, q: string) =>
        ['scenario-mentions', campaignId, q] as const,
    mentionNames: (campaignId: string) =>
        ['scenario-mention-names', campaignId] as const,
    search: (campaignId: string, q: string) =>
        ['scenario-search', campaignId, q] as const,
    summaries: (campaignId: string) =>
        ['scenario-summaries', campaignId] as const,
    index: (campaignId: string) => ['scenario-index', campaignId] as const,
};

/** Queries that show the pages, their text included */
export const scenarioWriteKeys = (campaignId: string) =>
    [
        scenarioKeys.list(campaignId),
        ['scenario-page', campaignId],
        ['scenario-versions', campaignId],
        ['scenario-mentions', campaignId],
        ['scenario-search', campaignId],
    ] as const;
