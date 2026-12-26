import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    assertNotInActiveBattle,
    type CharacterGate,
    type CharacterRow,
    ContentError,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { rerollTokenOn } from '@/lib/server/systems/kit';
import { storedColumnUpdate } from '@/lib/utils/rules/systems/columns/stored-columns';

export async function setInspiration(
    { access, character }: CharacterGate<CharacterRow>,
    value: boolean
) {
    if (!rerollTokenOn(access.campaign.rules))
        throw new ContentError(API_ERRORS.OOC_INSPIRATION_DISABLED, 409);

    await prisma.$transaction(async (tx) => {
        const fresh = (await lockCharacters(tx, [character.id])).get(
            character.id
        );

        if (!fresh) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

        await assertNotInActiveBattle(
            character.campaignId,
            [character.id],
            undefined,
            tx
        );

        await tx.character.update({
            where: { id: character.id },
            data: storedColumnUpdate(
                fresh,
                'inspiration',
                value
            ) as Prisma.CharacterUpdateInput,
        });
        await writeCharacterLog(tx, [
            {
                campaignId: character.campaignId,
                characterId: character.id,
                actorUserId: access.userId,
                kind: 'inspiration',
                data: { value },
            },
        ]);
    });

    return { inspiration: value };
}
