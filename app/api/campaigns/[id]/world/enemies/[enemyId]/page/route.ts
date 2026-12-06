import {
    getEnemyPageHandler,
    putEnemyPageHandler,
} from '@/lib/server/world/location-enemy-page-handlers';

type Params = { params: Promise<{ id: string; enemyId: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id, enemyId } = await params;

    return getEnemyPageHandler(id, enemyId);
}

export async function PUT(req: Request, { params }: Params) {
    const { id, enemyId } = await params;

    return putEnemyPageHandler(req, id, enemyId);
}
