import { after } from 'next/server';

import 'server-only';
import { notifyChannelName } from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';

export function publishToUsers(
    userIds: string[],
    event: string,
    payload: unknown,
    context: { action: string }
): void {
    const send = () =>
        Promise.all(
            userIds.map((u) =>
                safePusherTrigger(
                    pusherServer,
                    notifyChannelName(u),
                    event,
                    payload,
                    context
                )
            )
        );

    try {
        after(send);
    } catch {
        // outside a request scope (tsx scripts): fire and forget
        void send();
    }
}
