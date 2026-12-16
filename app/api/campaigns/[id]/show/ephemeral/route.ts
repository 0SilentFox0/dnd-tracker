import { relayShowEphemeral } from './ephemeral-handler';

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
    return relayShowEphemeral(req, (await params).id);
}
