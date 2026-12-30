import {
    getCampaignLoreHandler,
    patchCampaignLoreHandler,
} from '@/lib/server/campaigns/lore/handlers';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
    return getCampaignLoreHandler((await params).id);
}

export async function PATCH(req: Request, { params }: Params) {
    return patchCampaignLoreHandler(req, (await params).id);
}
