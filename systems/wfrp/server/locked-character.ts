import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import {
    assertNotInActiveBattle,
    type CharacterGate,
    characteristicsJson,
    ContentError,
    lockCharacters,
    prisma,
} from '@/lib/server/systems/kit';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export type LockedCharacter = NonNullable<
    Awaited<ReturnType<typeof lockCharacters>> extends Map<string, infer V>
        ? V
        : never
>;

export function assertActiveCharacter({ character }: CharacterGate): void {
    if (character.status !== CharacterStatus.ACTIVE)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);
}

export async function lockCharacterRow(
    tx: Tx,
    characterId: string
): Promise<LockedCharacter> {
    const locked = (await lockCharacters(tx, [characterId])).get(characterId);

    if (!locked) throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

    return locked;
}

export function withLockedCharacter<T>(
    { access, character }: CharacterGate,
    run: (tx: Tx, locked: LockedCharacter) => Promise<T>
) {
    return prisma.$transaction(async (tx) => {
        const locked = await lockCharacterRow(tx, character.id);

        await assertNotInActiveBattle(
            access.campaign.id,
            [character.id],
            WFRP_ERRORS.CORRUPTION_IN_BATTLE,
            tx
        );

        return run(tx, locked);
    });
}

/** One write for the sheet columns the settle step touches */
export const saveSettled = (
    tx: Tx,
    characterId: string,
    characteristics: object,
    resources: Record<string, unknown>
) =>
    tx.character.update({
        where: { id: characterId },
        data: {
            characteristics: characteristicsJson(characteristics),
            resources: characteristicsJson(resources),
        },
    });
