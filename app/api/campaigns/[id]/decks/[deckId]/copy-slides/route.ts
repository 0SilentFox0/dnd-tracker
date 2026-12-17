import { copySlidesHandler } from './copy-slides-handler';

type Params = { params: Promise<{ id: string; deckId: string }> };

export async function POST(req: Request, { params }: Params) {
    const { id, deckId } = await params;

    return copySlidesHandler(req, id, deckId);
}
