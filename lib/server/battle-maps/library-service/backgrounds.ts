import { API_ERRORS } from '@/lib/constants/api-errors';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { removeUnreferencedBackgrounds } from '@/lib/server/battle-maps/background-cleanup';
import { verifyBattleMapBackground } from '@/lib/server/battle-maps/background-upload';
import { ContentError } from '@/lib/server/content/errors';
import { resolveMapBackgroundForPersistence } from '@/lib/supabase/storage/battle-map-storage';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';

/** Mirrors an external background into project storage so linked battles never copy a foreign URL. */
export async function withStoredBackground<T extends BattleMapInput>(
    input: T,
    campaignId: string,
    current?: string | null
): Promise<T> {
    const background = input.map.background;

    if (
        background &&
        background !== current &&
        isHostedOnProjectStorage(background)
    ) {
        const check = await verifyBattleMapBackground(campaignId, background);

        if (check === 'unavailable')
            throw new ContentError(API_ERRORS.INTERNAL, 503);

        if (check === 'invalid') {
            await removeUnreferencedBackgrounds(campaignId, [background]);

            throw new ContentError(
                API_ERRORS.BATTLE_MAP_BACKGROUND_INVALID,
                400
            );
        }
    }

    const r = await resolveMapBackgroundForPersistence(input.map.background, {
        campaignId,
        current,
    });

    if (!r.ok) throw new ContentError(r.message, 400, undefined, r.params);

    return {
        ...input,
        map: { ...input.map, background: r.background ?? null },
    } as T;
}
