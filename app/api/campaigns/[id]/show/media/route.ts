import { searchShowMediaHandler } from './media-handler';

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    return searchShowMediaHandler(req, (await params).id);
}
