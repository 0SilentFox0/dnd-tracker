import { NextResponse } from 'next/server';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_BUNDLE_BYTES } from '@/lib/schemas/content/templates';
import { assertCanCreateCampaign } from '@/lib/server/campaigns/lifecycle/campaign-limit';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { bundleErrorResponse } from '@/lib/server/templates/bundle-error';
import { importCampaignSchema } from '@/lib/server/templates/import/schema';
import { unpackImportRequest } from '@/lib/server/templates/import/unpack-import';
import { ensureDbUser } from '@/lib/server/users/db-user';
import { requireAuthUser } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export async function POST(request: Request) {
    try {
        const authResult = await requireAuthUser();

        if (authResult instanceof NextResponse) return authResult;

        const { userId, authUser } = authResult;

        const unpacked = await unpackImportRequest(request);

        if (unpacked instanceof NextResponse) return unpacked;

        const data = await parseBody(
            importCampaignSchema,
            unpacked.request,
            API_ERRORS.BUNDLE_INVALID,
            { maxBytes: unpacked.maxBytes }
        );

        if (data instanceof NextResponse) return data;

        if (JSON.stringify(data.bundle).length > MAX_BUNDLE_BYTES) {
            return errorResponse(API_ERRORS.BUNDLE_TOO_LARGE, 413);
        }

        await ensureDbUser(authUser);

        await assertCanCreateCampaign(userId);

        const { campaign, warnings } = await createCampaignFromBundle({
            userId,
            name: data.name,
            bundle: data.bundle,
            enforceCampaignLimit: true,
        });

        await invalidateCampaignLists([userId]);

        return NextResponse.json({ ...campaign, warnings });
    } catch (error) {
        return (
            bundleErrorResponse(error) ??
            handleApiError(error, { action: 'import campaign' })
        );
    }
}
