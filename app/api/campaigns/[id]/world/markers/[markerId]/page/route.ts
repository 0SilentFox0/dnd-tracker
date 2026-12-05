import {
    getLocationPageHandler,
    putLocationPageHandler,
} from '@/lib/server/world/location-page-handlers';

type Params = { params: Promise<{ id: string; markerId: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id, markerId } = await params;

    return getLocationPageHandler(id, markerId);
}

export async function PUT(req: Request, { params }: Params) {
    const { id, markerId } = await params;

    return putLocationPageHandler(req, id, markerId);
}
