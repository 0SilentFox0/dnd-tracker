const RETRY_SECONDS = 3600;

/** A webhook may keep failing only for a fresh event: endless failures make Stripe disable the endpoint. */
export const isFreshEvent = (createdSeconds: number | undefined): boolean =>
    createdSeconds !== undefined &&
    Date.now() / 1000 - createdSeconds < RETRY_SECONDS;
