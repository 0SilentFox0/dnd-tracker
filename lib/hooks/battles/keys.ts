export const battleKeys = {
    scene: (campaignId: string, battleId: string) =>
        ['battle', campaignId, battleId] as const,
    /** `finishedAt` tells one finish of the battle from the next: after a reset or a rollback it is fought again */
    summary: (
        campaignId: string,
        battleId: string,
        finishedAt: string | undefined
    ) => ['battle-summary', campaignId, battleId, finishedAt ?? null] as const,
    list: (campaignId: string) => ['battles', campaignId] as const,
    briefs: (campaignId: string) => ['battle-briefs', campaignId] as const,
    active: () => ['active-battles'] as const,
    balance: (campaignId: string) => ['battle-balance', campaignId] as const,
    balanceAll: () => ['battle-balance'] as const,
    audio: (campaignId: string, battleId: string) =>
        ['battle-audio', campaignId, battleId] as const,
};

export const battleQueryKey = battleKeys.scene;
