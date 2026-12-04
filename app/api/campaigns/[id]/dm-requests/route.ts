import { listDmRequestsHandler } from '@/lib/server/campaigns/dm-requests';

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    return listDmRequestsHandler(id);
}
