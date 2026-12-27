import '@/lib/server/systems/registry';
import { readMagicFacts } from '@/lib/server/campaigns/rules/magic-facts';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { privateJson } from '@/lib/utils/api/response/api-response';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
    const { id } = await params;

    return withDM(id, 'read magic facts', async () =>
        privateJson(await readMagicFacts(id, await loadRules(id)))
    );
}
