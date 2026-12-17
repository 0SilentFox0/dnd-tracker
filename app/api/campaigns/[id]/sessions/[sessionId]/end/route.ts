import { sessionEndHandler } from '@/lib/server/sessions/handlers';

type Params = { params: Promise<{ id: string; sessionId: string }> };

export async function POST(req: Request, { params }: Params) {
    const { id, sessionId } = await params;

    return sessionEndHandler(req, id, sessionId);
}
