import {
    advanceClockHandler,
    getClockHandler,
} from '@/lib/server/campaigns/clock-handlers';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id } = await params;

    return getClockHandler(id);
}

export async function POST(req: Request, { params }: Params) {
    const { id } = await params;

    return advanceClockHandler(req, id);
}
