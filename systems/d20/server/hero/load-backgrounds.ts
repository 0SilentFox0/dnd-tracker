import 'server-only';
import { getCachedBackgrounds } from '@/lib/server/systems/kit';
import type { ContextPreparer } from '@/lib/server/systems/types';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { toBackgroundData } from '@/systems/d20/rules/backgrounds/row';
import type { BackgroundData } from '@/types/backgrounds';

export async function loadBackground(
    campaignId: string,
    id: string | null | undefined
): Promise<BackgroundData | null> {
    if (!id) return null;

    const row = (await getCachedBackgrounds(campaignId)).find(
        (b) => b.id === id
    );

    return row ? toBackgroundData(row) : null;
}

/** One read of the background library for a whole party */
export const prepareBackgrounds: ContextPreparer = async (
    campaignId,
    context,
    { characters }
) => {
    if (!classesEnabled(context.rules)) return;

    const rows = characters.some((c) => c.backgroundId)
        ? await getCachedBackgrounds(campaignId)
        : [];

    context.backgroundsById = Object.fromEntries(
        rows.map((row) => [row.id, toBackgroundData(row)])
    );
};
