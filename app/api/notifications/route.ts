import { NextResponse } from 'next/server';

import { listUnread } from '@/lib/server/notifications/store';
import { withUser } from '@/lib/utils/api/access/with-user';

export function GET() {
    return withUser('list my notifications', async (userId) => {
        return NextResponse.json(await listUnread(userId));
    });
}
