import { NextResponse } from 'next/server';

import { listUnread } from '@/lib/server/notifications/store';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';

export async function GET() {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        return NextResponse.json(await listUnread(auth.userId));
    } catch (error) {
        return handleApiError(error, { action: 'list my notifications' });
    }
}
