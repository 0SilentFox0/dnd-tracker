import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';

export async function readArtifactRefs({
    id,
}: {
    id: string;
}): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(id, false);

        if (access instanceof NextResponse) return access;

        const refs = await prisma.artifact.findMany({
            where: { campaignId: id, slug: { not: null } },
            select: { slug: true, name: true, icon: true },
        });

        return NextResponse.json(refs, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (error) {
        return handleApiError(error, { action: 'list artifact refs' });
    }
}
