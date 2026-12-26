export const ASSISTANT_POLLING = {
    intentsMs: 10000,
    // while the signal of a new intent arrives by Pusher
    intentsLiveMs: 120000,
    executingReceiptMs: 2000,
    recoveryMs: 2000,
    recoveryMaxMs: 8000,
} as const;
