import { answerDmRequestHandler } from '@/lib/server/campaigns/dm-requests';

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string; logId: string }> }
) {
    const { id, logId } = await params;

    return answerDmRequestHandler(req, id, logId);
}
