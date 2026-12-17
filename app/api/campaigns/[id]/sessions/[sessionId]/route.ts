import { sessionDetailHandler } from '@/lib/server/sessions/handlers';

type Params = { params: Promise<{ id: string; sessionId: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id, sessionId } = await params;

    return sessionDetailHandler(id, sessionId);
}
