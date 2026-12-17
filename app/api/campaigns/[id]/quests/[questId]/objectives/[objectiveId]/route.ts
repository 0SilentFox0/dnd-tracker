import { setObjectiveStateHandler } from '@/lib/server/quests/handlers';

export async function PATCH(
    req: Request,
    {
        params,
    }: { params: Promise<{ id: string; questId: string; objectiveId: string }> }
) {
    const { id, questId, objectiveId } = await params;

    return setObjectiveStateHandler(req, id, questId, objectiveId);
}
