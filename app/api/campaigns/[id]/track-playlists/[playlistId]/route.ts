import {
    deletePlaylistHandler,
    renamePlaylistHandler,
    setPlaylistItemsHandler,
} from '@/lib/server/audio/playlist-handlers';

type Params = { params: Promise<{ id: string; playlistId: string }> };

export async function PATCH(req: Request, { params }: Params) {
    const { id, playlistId } = await params;

    return renamePlaylistHandler(req, id, playlistId);
}

export async function DELETE(_req: Request, { params }: Params) {
    const { id, playlistId } = await params;

    return deletePlaylistHandler(id, playlistId);
}

export async function PUT(req: Request, { params }: Params) {
    const { id, playlistId } = await params;

    return setPlaylistItemsHandler(req, id, playlistId);
}
