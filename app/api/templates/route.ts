import { NextResponse } from 'next/server';

import { listTemplates } from '@/lib/server/templates/list-templates';
import { withUser } from '@/lib/utils/api/access/with-user';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function GET() {
    return withUser('list templates', async (userId) => {
        return NextResponse.json(await listTemplates(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
