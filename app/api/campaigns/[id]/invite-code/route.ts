import { NextResponse } from 'next/server';

import { rotateInviteCode } from '@/lib/server/campaigns/action-service';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';

export async function POST(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const access = await requireDM(id);

        if (access instanceof NextResponse) return access;

        return NextResponse.json(
            await rotateInviteCode(sessionDmActor(id, access.userId))
        );
    } catch (error) {
        return handleApiError(error, { action: 'rotate invite code' });
    }
}
