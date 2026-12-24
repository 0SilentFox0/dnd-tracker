import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import { operationAccess } from './campaign-access';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { Actor } from '@/lib/utils/api/actor';
import { type CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { withStoredColumns } from '@/lib/utils/rules/systems/column-view';

export type CharacterWithInventory = Prisma.CharacterGetPayload<{
    include: { inventory: true };
}>;

export type CharacterRow = {
    id: string;
    campaignId: string;
    controlledBy: string | null;
};

export type CharacterGate<C = CharacterWithInventory> = {
    access: CampaignAccessResult;
    character: C;
};

export type GateOptions = {
    dmOnly?: boolean;
    actor?: Actor;
    access?: CampaignAccessResult;
    notFound?: string;
    foreign404?: boolean;
};

export const loadCharacterWithInventory = (characterId: string) =>
    prisma.character.findUnique({
        where: { id: characterId },
        include: { inventory: true },
    });

const loadCharacterRow = (characterId: string) =>
    prisma.character.findUnique({
        where: { id: characterId },
        select: { id: true, campaignId: true, controlledBy: true },
    });

export async function gateCharacter<
    T extends { campaignId: string; controlledBy?: string | null },
>(
    campaignId: string,
    query: PromiseLike<T | null>,
    dmOnly: boolean,
    actor?: Actor,
    preloaded?: CampaignAccessResult,
    notFound: string = API_ERRORS.CHARACTER_NOT_FOUND,
    foreign404 = false
): Promise<CharacterGate<T> | NextResponse> {
    const access =
        preloaded ?? (await operationAccess(campaignId, dmOnly, actor));

    if (access instanceof NextResponse) return access;

    if (preloaded && dmOnly && !access.isDM)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    const found = foreign404 ? await query : null;

    const character = foreign404
        ? found && found.campaignId === campaignId
            ? found
            : errorResponse(notFound, 404)
        : await loadOwned(query, campaignId, notFound);

    if (character instanceof NextResponse) return character;

    if (!access.isDM && character.controlledBy !== access.userId)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    return {
        access,
        character: withStoredColumns(character),
    };
}

/** The caller's own select: the query is lazy, it runs after the access check */
export const requireCharacterOf = <
    T extends { campaignId: string; controlledBy?: string | null },
>(
    campaignId: string,
    query: PromiseLike<T | null>,
    opts: GateOptions = {}
) =>
    gateCharacter(
        campaignId,
        query,
        !!opts.dmOnly,
        opts.actor,
        opts.access,
        opts.notFound,
        opts.foreign404
    );

export const requireCharacterAccess = (
    campaignId: string,
    characterId: string,
    opts?: GateOptions
) =>
    requireCharacterOf(
        campaignId,
        loadCharacterWithInventory(characterId),
        opts
    );

export const requireCharacterRow = (
    campaignId: string,
    characterId: string,
    opts?: GateOptions
) => requireCharacterOf(campaignId, loadCharacterRow(characterId), opts);

export const requireCharacterRecord = (
    campaignId: string,
    characterId: string,
    opts?: GateOptions
) =>
    requireCharacterOf(
        campaignId,
        prisma.character.findUnique({ where: { id: characterId } }),
        opts
    );
