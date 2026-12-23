import { after } from 'next/server';

import 'server-only';
import { pusherServer } from '@/lib/pusher/server';
import { logger } from '@/lib/utils/common/logger';

/** Channel access is checked only on subscribe, so a revoked role must drop the user's open connections; the client reconnects and re-authorizes. */
export function terminateUserSockets(
    userId: string,
    context: { action: string; campaignId?: string }
): void {
    const send = async () => {
        try {
            await pusherServer.terminateUserConnections(userId);
        } catch (err) {
            logger.error('[pusher] terminate connections failed', context, err);
        }
    };

    try {
        after(send);
    } catch {
        // outside a request scope (tsx scripts): fire and forget
        void send();
    }
}
