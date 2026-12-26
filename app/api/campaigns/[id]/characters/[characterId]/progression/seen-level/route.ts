import { markLevelSeen } from '@/lib/server/characters/core/seen-level-handler';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export async function POST(
    _request: Request,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    try {
        const { id, characterId } = await params;

        return await markLevelSeen(id, characterId);
    } catch (error) {
        return handleApiError(error, { action: 'mark level seen' });
    }
}
