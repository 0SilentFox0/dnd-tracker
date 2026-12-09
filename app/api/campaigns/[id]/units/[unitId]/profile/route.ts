import {
    getUnitProfileHandler,
    putUnitProfileHandler,
} from '@/lib/server/units/profile-handlers';

type Params = { params: Promise<{ id: string; unitId: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id, unitId } = await params;

    return getUnitProfileHandler(id, unitId);
}

export async function PUT(req: Request, { params }: Params) {
    const { id, unitId } = await params;

    return putUnitProfileHandler(req, id, unitId);
}
