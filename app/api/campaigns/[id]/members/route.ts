import { NextResponse } from 'next/server';

import type { CampaignRoleValue } from '@/lib/constants/campaign/campaigns';
import { loadCampaignMembers } from '@/lib/server/campaigns/action-service';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import type { CampaignMember } from '@/types/campaign/campaigns';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return withAccess(id, 'list campaign members', async (access) => {
        const rows = await loadCampaignMembers(id);

        const members: CampaignMember[] = rows.map(({ user, role }) => ({
            id: user.id,
            displayName: user.displayName,
            role: role as CampaignRoleValue,
            ...(access.isDM && { email: user.email }),
        }));

        return NextResponse.json(members, {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
