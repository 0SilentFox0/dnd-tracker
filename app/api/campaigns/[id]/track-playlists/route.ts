import {
    createPlaylistHandler,
    listPlaylistsHandler,
} from '@/lib/server/audio/playlist-handlers';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id } = await params;

    return listPlaylistsHandler(id);
}

export async function POST(req: Request, { params }: Params) {
    const { id } = await params;

    return createPlaylistHandler(req, id);
}
