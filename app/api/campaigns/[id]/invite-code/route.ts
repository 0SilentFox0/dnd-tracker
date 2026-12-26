import { NextResponse } from 'next/server';

import { rotateInviteCode } from '@/lib/server/campaigns/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';

export async function POST(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return withDM(id, 'rotate invite code', async (access) => {
        return NextResponse.json(
            await rotateInviteCode(sessionDmActor(id, access.userId))
        );
    });
}
