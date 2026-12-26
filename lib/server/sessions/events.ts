import { after } from 'next/server';

import 'server-only';
import { prisma } from '@/lib/db';
import { SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';
import { publishToUsers } from '@/lib/server/notifications/publish-to-users';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import type { SessionChangedEvent } from '@/types/campaign/sessions';

export async function publishSessionChanged(
    campaignId: string,
    change: Pick<SessionChangedEvent, 'sessionId' | 'active'>
): Promise<void> {
    const members = await prisma.campaignMember.findMany({
        where: { campaignId },
        select: { userId: true },
    });

    const event: SessionChangedEvent = { campaignId, ...change };

    publishToUsers(
        members.map((m) => m.userId),
        SESSION_CHANGED_EVENT,
        event,
        { action: 'session changed' }
    );
}

export function announceSessionChange(
    campaignId: string,
    change: Pick<SessionChangedEvent, 'sessionId' | 'active'>
): void {
    after(() => publishSessionChanged(campaignId, change));
    publishWorldChanged(campaignId, null, { kind: 'session' });
}
