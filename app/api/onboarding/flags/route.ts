import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { campaignIdFromChecklistKey } from '@/lib/onboarding/flag-keys';
import { setOnboardingFlagSchema } from '@/lib/schemas';
import { setOnboardingFlag } from '@/lib/server/onboarding/flags';
import { withBody } from '@/lib/utils/api/access/with-user';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';

export function PUT(request: Request) {
    return withBody(
        'set onboarding flag',
        request,
        setOnboardingFlagSchema,
        async (userId, body) => {
            const campaignId = campaignIdFromChecklistKey(body.key);

            if (campaignId) {
                const access = await requireCampaignAccess(campaignId);

                if (access instanceof NextResponse) return access;
            }

            await setOnboardingFlag(userId, body.key, body.value ?? null);

            return NextResponse.json({ ok: true });
        }
    );
}
