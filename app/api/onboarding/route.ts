import { NextResponse } from 'next/server';

import { readOnboardingFlags } from '@/lib/server/onboarding/flags';
import { withUser } from '@/lib/utils/api/access/with-user';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function GET() {
    return withUser('read onboarding flags', async (userId) => {
        return NextResponse.json(await readOnboardingFlags(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
