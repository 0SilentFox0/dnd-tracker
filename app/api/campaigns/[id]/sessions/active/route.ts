import { activeSessionHandler } from '@/lib/server/sessions/handlers';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id } = await params;

    return activeSessionHandler(id);
}
