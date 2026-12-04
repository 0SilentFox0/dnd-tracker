import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { advanceGameClock } from '@/lib/server/campaigns/game-clock';
import type { CharacterGate } from '@/lib/server/characters/access';
import { lockCharacters } from '@/lib/server/characters/lock';
import { ContentError } from '@/lib/server/content/errors';
import { readSheetEffects } from '@/lib/utils/characters/sheet-effects/read';

export async function removeSheetEffectFor(
    { character }: CharacterGate,
    { entryId }: { entryId: string }
) {
    return prisma.$transaction(async (tx) => {
        const locked = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        const gameMinutes = await advanceGameClock(
            tx,
            character.campaignId,
            0
        );

        const list = readSheetEffects(locked?.sheetEffects, gameMinutes);

        if (!list.some((e) => e.id === entryId))
            throw new ContentError(API_ERRORS.NOT_FOUND, 404);

        await tx.character.update({
            where: { id: character.id },
            data: {
                sheetEffects: list.filter(
                    (e) => e.id !== entryId
                ) as unknown as Prisma.InputJsonValue,
            },
        });

        return { ok: true };
    });
}
