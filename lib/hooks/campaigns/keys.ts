export const campaignKeys = {
    members: (campaignId: string) => ['campaign-members', campaignId] as const,
    detail: (campaignId: string) => ['campaign', campaignId] as const,
    rules: (campaignId: string) => ['campaign-rules', campaignId] as const,
    system: (campaignId: string) => ['campaign-system', campaignId] as const,
    rulesHistory: (campaignId: string) =>
        ['campaign-rules-history', campaignId] as const,
    rulesVersion: (campaignId: string, number: number) =>
        ['campaign-rules-version', campaignId, number] as const,
    conditionUsage: (campaignId: string, key: string) =>
        ['campaign-condition-usage', campaignId, key] as const,
    actionFacts: (campaignId: string) =>
        ['campaign-action-facts', campaignId] as const,
    magicFacts: (campaignId: string) =>
        ['campaign-magic-facts', campaignId] as const,
    clock: (campaignId: string) => ['campaign-clock', campaignId] as const,
    dmRequests: (campaignId: string) =>
        ['campaign-dm-requests', campaignId] as const,
    templates: () => ['campaign-templates'] as const,
    sourceDiff: (campaignId: string) =>
        ['campaign-source-diff', campaignId] as const,
};
