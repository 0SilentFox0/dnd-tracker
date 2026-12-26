import 'server-only';
import {
    ASSISTANT_INTENTS_EVENT,
    notifyChannelName,
} from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';

/** A signal only: the review of the DM who owns the new intent reads it through its own route. */
export const announceIntents = (userId: string, campaignId: string) =>
    safePusherTrigger(
        pusherServer,
        notifyChannelName(userId),
        ASSISTANT_INTENTS_EVENT,
        { campaignId },
        { action: 'assistant intent' }
    );
