import { NextResponse } from 'next/server';

import { battleBalance } from '@/lib/server/battles/action-service';
import { balanceSchema } from '@/lib/server/battles/balance/balance-schema';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: campaignId } = await params;

    return withDM(
        campaignId,
        'balance: GET entity stats',
        async (accessResult) => {
            const payload = await battleBalance(
                campaignId,
                undefined,
                accessResult.campaign.rules
            );

            return NextResponse.json(payload);
        }
    );
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: campaignId } = await params;

    return withDM(
        campaignId,
        'balance: POST recommendations',
        async (accessResult) => {
            const data = await parseBody(balanceSchema, request);

            if (data instanceof NextResponse) return data;

            const response = await battleBalance(
                campaignId,
                data,
                accessResult.campaign.rules
            );

            return NextResponse.json(response);
        }
    );
}
