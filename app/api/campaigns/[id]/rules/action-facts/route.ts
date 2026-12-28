import '@/lib/server/systems/registry';
import { readActionFacts } from '@/lib/server/campaigns/rules/action-facts';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { privateJson } from '@/lib/utils/api/response/api-response';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
    const { id } = await params;

    return withDM(id, 'read action facts', async () =>
        privateJson(await readActionFacts(id))
    );
}
