import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { resetOnboardingSchema } from '@/lib/schemas';
import { resetOnboardingFlags } from '@/lib/server/onboarding/flags';
import { withBody } from '@/lib/utils/api/access/with-user';

export function POST(request: Request) {
    return withBody(
        'reset onboarding',
        request,
        resetOnboardingSchema,
        async (userId, body) => {
            await resetOnboardingFlags(userId, body.scope);

            return NextResponse.json({ ok: true });
        }
    );
}
