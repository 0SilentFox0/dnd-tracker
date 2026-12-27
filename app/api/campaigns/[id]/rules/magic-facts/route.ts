import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { readMagicFacts } from '@/lib/server/campaigns/rules/magic-facts';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { requireDM } from '@/lib/utils/api/api-auth';
import { privateJson } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
    const { id } = await params;

    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    try {
        return privateJson(await readMagicFacts(id, await loadRules(id)));
    } catch (error) {
        return handleApiError(error, { action: 'read magic facts' });
    }
}
