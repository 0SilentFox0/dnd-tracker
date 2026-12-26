import { NextResponse } from 'next/server';

import { readOnboardingFlags } from '@/lib/server/onboarding/flags';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { withUser } from '@/lib/utils/api/with-user';

export function GET() {
    return withUser('read onboarding flags', async (userId) => {
        return NextResponse.json(await readOnboardingFlags(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
