import {
    getSpellProfileHandler,
    putSpellProfileHandler,
} from '@/lib/server/spells/profile-handlers';

type Params = { params: Promise<{ id: string; spellId: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id, spellId } = await params;

    return getSpellProfileHandler(id, spellId);
}

export async function PUT(req: Request, { params }: Params) {
    const { id, spellId } = await params;

    return putSpellProfileHandler(req, id, spellId);
}
