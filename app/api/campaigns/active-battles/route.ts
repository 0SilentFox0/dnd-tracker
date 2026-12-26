import { NextResponse } from 'next/server';

import { listActiveSessions } from '@/lib/server/campaigns/active-sessions';
import { withUser } from '@/lib/utils/api/access/with-user';

export function GET(request: Request) {
    return withUser('list active battles', async (userId) => {
        const withShows =
            new URL(request.url).searchParams.get('withShows') === '1';

        return NextResponse.json(await listActiveSessions(userId, withShows));
    });
}
