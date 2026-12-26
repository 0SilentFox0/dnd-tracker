import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { EMPTY_INVENTORY } from '@/lib/server/characters/core/empty-inventory';
import { lockPlayerDrafts } from '@/lib/server/characters/draft-lock';
import { lockCharacters } from '@/lib/server/characters/lock';
import { loadOwned } from '@/lib/utils/api/access/load-owned';

export const countActiveCharactersOf = (campaignId: string, userId: string) =>
    prisma.character.count({
        where: { campaignId, controlledBy: userId, ...ACTIVE_CHARACTER },
    });

const ownDrafts = (campaignId: string, userId: string) => ({
    campaignId,
    controlledBy: userId,
    type: CharacterType.PLAYER,
});

export const countPlayerCharacters = (campaignId: string, userId: string) =>
    prisma.character.count({ where: ownDrafts(campaignId, userId) });

export const deletePendingDraft = (characterId: string) =>
    prisma.character.deleteMany({
        where: { id: characterId, status: CharacterStatus.PENDING },
    });

/** Re-checks the limit under an advisory lock; `reject` returns an error key or null. */
export async function insertPlayerDraft(params: {
    campaignId: string;
    userId: string;
    reject: (existing: number) => string | null;
    data: Omit<
        Prisma.CharacterUncheckedCreateInput,
        'campaignId' | 'type' | 'status' | 'controlledBy' | 'level'
    >;
    inventory?: Partial<
        Omit<Prisma.CharacterInventoryUncheckedCreateInput, 'characterId'>
    >;
}): Promise<
    { error: string } | { created: Prisma.CharacterGetPayload<object> }
> {
    const { campaignId, userId, reject, data, inventory } = params;

    return prisma.$transaction(async (tx) => {
        await lockPlayerDrafts(tx, campaignId, userId);

        const rejection = reject(
            await tx.character.count({ where: ownDrafts(campaignId, userId) })
        );

        if (rejection) return { error: rejection };

        const created = await tx.character.create({
            data: {
                ...data,
                campaignId,
                type: CharacterType.PLAYER,
                status: CharacterStatus.PENDING,
                controlledBy: userId,
                level: 1,
            },
        });

        await tx.characterInventory.create({
            data: { characterId: created.id, ...EMPTY_INVENTORY, ...inventory },
        });

        return { created };
    });
}

export const loadOwnedDraftCharacter = (
    campaignId: string,
    characterId: string
) =>
    loadOwned(
        prisma.character.findUnique({
            where: { id: characterId },
            select: {
                campaignId: true,
                controlledBy: true,
                status: true,
                race: true,
                goals: true,
                skills: true,
                backgroundId: true,
                backgroundChoices: true,
                backgroundFeatPicks: true,
                raceChoices: true,
                feats: true,
                classes: true,
                characteristics: true,
            },
        }),
        campaignId,
        API_ERRORS.CHARACTER_NOT_FOUND
    );

export type DraftUpdateOutcome =
    | { error: string; status: 400 | 404 }
    | { updated: Prisma.CharacterGetPayload<object> };

export async function updatePendingDraft(
    characterId: string,
    buildData: (current: {
        characteristics: Prisma.JsonValue;
        goals: Prisma.JsonValue;
    }) => Prisma.CharacterUncheckedUpdateInput
): Promise<DraftUpdateOutcome> {
    return prisma.$transaction(async (tx) => {
        await lockCharacters(tx, [characterId]);

        const current = await tx.character.findUnique({
            where: { id: characterId },
            select: { status: true, characteristics: true, goals: true },
        });

        if (!current)
            return { error: API_ERRORS.CHARACTER_NOT_FOUND, status: 404 };

        if (current.status !== CharacterStatus.PENDING)
            return { error: API_ERRORS.DRAFT_NOT_PENDING, status: 400 };

        const updated = await tx.character.update({
            where: { id: characterId },
            data: buildData(current),
        });

        return { updated };
    });
}

export async function readRaceAvatars(
    campaignId: string,
    race: string | undefined,
    take: number
) {
    const races = await prisma.race.findMany({
        where: { campaignId, ...(race ? { name: race } : {}) },
        select: { id: true, name: true },
    });

    const raceById = new Map(races.map((r) => [r.id, r]));

    const found = await prisma.unit.findMany({
        where: {
            campaignId,
            avatar: { not: '' },
            raceId: { in: [...raceById.keys()] },
        },
        select: { avatar: true, raceId: true },
        orderBy: { id: 'asc' },
        take,
    });

    return found.map((u) => ({
        avatar: u.avatar,
        race: u.raceId ? (raceById.get(u.raceId) ?? null) : null,
    }));
}
