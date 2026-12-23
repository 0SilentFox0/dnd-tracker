import { reorderScenarioHandler } from './reorder-handler';

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Params) {
    return reorderScenarioHandler(req, (await params).id);
}
