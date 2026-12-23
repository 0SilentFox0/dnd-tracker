import type PusherClient from 'pusher-js';

/** Sent by `terminateUserConnections`; pusher-js treats every 40xx as final and never reconnects by itself. */
const TERMINATED_CODE = 4009;

const BASE_DELAY_MS = 1_000;

const MAX_DELAY_MS = 60_000;

const STREAK_RESET_MS = 5 * 60_000;

interface CloseError {
    data?: { code?: number };
    error?: CloseError;
}

const closeCodeOf = (error: CloseError | null): number | undefined =>
    error?.data?.code ?? error?.error?.data?.code;

/** The new connection signs in and re-authorizes every channel, so a revoked one is refused by our auth route. */
export function reconnectAfterTermination(pusher: PusherClient): void {
    let terminated = false;

    let streak = 0;

    let lastAt = 0;

    pusher.connection.bind('error', (error: CloseError | null) => {
        if (closeCodeOf(error) === TERMINATED_CODE) terminated = true;
    });

    pusher.connection.bind('connected', () => {
        terminated = false;
    });

    pusher.connection.bind('disconnected', () => {
        if (!terminated) return;

        const now = Date.now();

        streak = now - lastAt > STREAK_RESET_MS ? 0 : streak + 1;
        lastAt = now;

        setTimeout(
            () => pusher.connect(),
            Math.min(BASE_DELAY_MS * 2 ** streak, MAX_DELAY_MS)
        );
    });
}
