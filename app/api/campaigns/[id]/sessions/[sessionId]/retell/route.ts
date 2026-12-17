import { retellHandler } from './retell-handler';

type Params = { params: Promise<{ id: string; sessionId: string }> };

export async function POST(req: Request, { params }: Params) {
    const { id, sessionId } = await params;

    return retellHandler(req, id, sessionId);
}
