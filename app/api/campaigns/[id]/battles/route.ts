import { NextResponse } from 'next/server';

import { battleRecordHttp } from '@/lib/server/battles/http';
import {
    listBattleBriefs,
    listCampaignBattles,
} from '@/lib/server/battles/read/list-battles';
import { withDM } from '@/lib/utils/api/access/as-dm';

type Params = { params: Promise<{ id: string }> };
export async function POST(req: Request, { params }: Params) {
    return battleRecordHttp(req, (await params).id, 'create');
}
export async function DELETE(req: Request, { params }: Params) {
    return battleRecordHttp(req, (await params).id, 'clear-history');
}

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return withDM(id, 'list battles', async () => {
        if (new URL(request.url).searchParams.get('brief') === '1') {
            return NextResponse.json(await listBattleBriefs(id));
        }

        return NextResponse.json(await listCampaignBattles(id));
    });
}
