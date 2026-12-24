import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { requireCharacterOf } from '@/lib/server/characters/access';
import type { Actor } from '@/lib/utils/api/actor';

const emptyInventory = (characterId: string) => ({
    characterId,
    gold: 0,
    silver: 0,
    copper: 0,
    equipped: {},
    backpack: [],
    items: [],
    stash: [],
    attuned: [],
});

export async function readInventory(
    campaignId: string,
    characterId: string,
    actor?: Actor
): Promise<NextResponse> {
    const gate = await requireCharacterOf(
        campaignId,
        prisma.character.findUnique({
            where: { id: characterId },
            select: { campaignId: true, controlledBy: true, inventory: true },
        }),
        { actor, notFound: API_ERRORS.NOT_FOUND, foreign404: true }
    );

    return gate instanceof NextResponse
        ? gate
        : NextResponse.json(
              gate.character.inventory ?? emptyInventory(characterId)
          );
}
