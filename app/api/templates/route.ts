import { NextResponse } from 'next/server';

import { listTemplates } from '@/lib/server/templates/list-templates';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { withUser } from '@/lib/utils/api/with-user';

export function GET() {
    return withUser('list templates', async (userId) => {
        return NextResponse.json(await listTemplates(userId), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
