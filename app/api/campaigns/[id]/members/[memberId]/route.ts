import { NextResponse } from 'next/server';
import { z } from 'zod';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import {
    removeCampaignMember,
    setCampaignMemberRole,
} from '@/lib/server/campaigns/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string; memberId: string }> }
) {
    const { id, memberId } = await params;

    return withDM(id, 'remove member', async (accessResult) => {
        await removeCampaignMember(
            sessionDmActor(id, accessResult.userId),
            memberId
        );

        return NextResponse.json({ success: true });
    });
}

const roleSchema = z.object({
    role: z.enum([CampaignRole.DM, CampaignRole.PLAYER]),
});

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string; memberId: string }> }
) {
    const { id, memberId } = await params;

    return withDM(id, 'set member role', async (accessResult) => {
        const body = await parseBody(roleSchema, request);

        if (body instanceof NextResponse) return body;

        await setCampaignMemberRole(
            sessionDmActor(id, accessResult.userId),
            memberId,
            body.role
        );

        return NextResponse.json({ success: true });
    });
}
