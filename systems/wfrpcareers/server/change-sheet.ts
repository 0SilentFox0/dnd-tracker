import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import {
    type CharacterGate,
    characteristicsJson,
    ContentError,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import {
    type Characteristics,
    keepForeign,
    readCharacteristics,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import {
    lockCharacterRow,
    type LockedCharacter,
    type Tx,
} from '@/systems/wfrp/server/public';
import type { PurchasePatch } from '@/systems/wfrpcareers/server/purchase-kinds';

type LogEntry = Parameters<typeof writeCharacterLog>[1][number];

export interface SheetChange {
    tx: Tx;
    locked: LockedCharacter;
    current: Characteristics;
    save: (next: Characteristics, patch?: PurchasePatch) => Promise<unknown>;
    log: (kind: LogEntry['kind'], data: LogEntry['data']) => Promise<unknown>;
}

/** One change of the advancement ledger: an active hero, its row locked until the transaction ends */
export async function changeSheet<T>(
    { access, character }: CharacterGate,
    run: (change: SheetChange) => Promise<T>
): Promise<T> {
    if (!ruleSystemOf(access.campaign.rules).advancement)
        throw new ContentError(WFRP_ERRORS.ADVANCE_NOT_SUPPORTED, 409);

    if (character.status !== CharacterStatus.ACTIVE)
        throw new ContentError(API_ERRORS.XP_CHARACTERS_INVALID, 400);

    return prisma.$transaction(async (tx) => {
        const locked = await lockCharacterRow(tx, character.id);

        return run({
            tx,
            locked,
            current: readCharacteristics(locked),
            save: (next, patch) =>
                tx.character.update({
                    where: { id: character.id },
                    data: {
                        characteristics: characteristicsJson(
                            keepForeign(locked.characteristics, next)
                        ),
                        ...patch,
                    },
                }),
            log: (kind, data) =>
                writeCharacterLog(tx, [
                    {
                        campaignId: character.campaignId,
                        characterId: character.id,
                        actorUserId: access.userId,
                        kind,
                        data,
                    },
                ]),
        });
    });
}
