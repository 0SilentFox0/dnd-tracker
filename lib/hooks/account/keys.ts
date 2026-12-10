export const accountKeys = {
    delete: ['account', 'delete'] as const,
    diceStyle: ['account', 'dice-style'] as const,
    campaignDiceStyles: (campaignId: string) =>
        ['account', 'dice-style', 'campaign', campaignId] as const,
};
