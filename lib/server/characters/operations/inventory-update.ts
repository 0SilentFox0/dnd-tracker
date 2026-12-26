import type { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import { requireCharacterRecord } from '../access';
import {
    characterHandler,
    defineCharacterOperation,
    dmCharacterGate,
} from '../operation-runner';
import {
    checkEquippedConflicts,
    checkSecondHand,
    type CurrentInventory,
    planEquipSlot,
    requireArtifactsInCampaign,
} from './inventory-checks';
import {
    type InventoryUpdate,
    updateInventorySchema,
} from './inventory-schema';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { InventoryLogKind } from '@/lib/constants/characters/inventory';
import { ARTIFACT_GRID_9 } from '@/lib/constants/content/artifacts';
import { prisma } from '@/lib/db';
import { lockCampaignArtifacts } from '@/lib/server/artifacts/lock';
import { ContentError } from '@/lib/server/content/errors';
import { writeInventoryLog } from '@/lib/server/inventory/log';
import type { Actor } from '@/lib/utils/api/access/actor';
import { normalizeStash } from '@/lib/utils/inventory/items';
import { parseRules } from '@/lib/utils/rules/schema';
import type { EquippedItems } from '@/types/characters/inventory';

type Gate = Exclude<
    Awaited<ReturnType<typeof requireCharacterRecord>>,
    NextResponse
>;

function inventoryScalars(
    data: InventoryUpdate,
    current: CurrentInventory,
    nextEquipped: EquippedItems | undefined,
    displaced: string | undefined
) {
    return {
        ...(data.gold !== undefined && { gold: data.gold }),
        ...(data.silver !== undefined && { silver: data.silver }),
        ...(data.copper !== undefined && { copper: data.copper }),
        ...(nextEquipped && {
            equipped: nextEquipped as Prisma.InputJsonValue,
        }),
        ...(data.equipSlot && {
            stash: [
                ...normalizeStash(current?.stash).filter(
                    (id) =>
                        id !== data.equipSlot?.artifactId && id !== displaced
                ),
                ...(displaced ? [displaced] : []),
            ],
        }),
        ...(data.backpack && {
            backpack: data.backpack as Prisma.InputJsonValue,
        }),
        ...(data.items && { items: data.items as Prisma.InputJsonValue }),
    };
}

async function updateInventoryCore(
    { access, character }: Gate,
    data: InventoryUpdate
) {
    const campaignId = character.campaignId;

    const characterId = character.id;

    if (
        data.equipSlot &&
        !ARTIFACT_GRID_9.some((cell) => cell.key === data.equipSlot?.slot)
    ) {
        throw new ContentError(API_ERRORS.ARTIFACT_UNKNOWN_SLOT, 400);
    }

    const rules = parseRules(access.campaign?.rules);

    return prisma.$transaction(async (tx) => {
        await lockCampaignArtifacts(tx, campaignId);

        const current = await tx.characterInventory.findUnique({
            where: { characterId },
        });

        let nextEquipped: EquippedItems | undefined = data.equipped as
            | EquippedItems
            | undefined;

        let displaced: string | undefined;

        if (data.equipSlot?.artifactId)
            await requireArtifactsInCampaign(
                tx,
                campaignId,
                data.equipSlot.artifactId
            );

        if (data.equipSlot)
            ({ nextEquipped, displaced } = planEquipSlot(
                current,
                data.equipSlot
            ));

        await checkSecondHand(tx, { campaignId, rules }, nextEquipped, current);

        if (nextEquipped)
            await checkEquippedConflicts(
                tx,
                { campaignId, characterId, rules },
                nextEquipped,
                data.equipSlot
            );

        const scalars = inventoryScalars(
            data,
            current,
            nextEquipped,
            displaced
        );

        const inventory = await tx.characterInventory.upsert({
            where: { characterId },
            update: scalars,
            create: {
                characterId,
                equipped: {},
                backpack: [],
                items: [],
                stash: [],
                ...scalars,
            },
        });

        if (data.equipSlot && displaced) {
            await writeInventoryLog(tx, [
                {
                    campaignId,
                    characterId,
                    actorUserId: access.userId,
                    kind: data.equipSlot.artifactId
                        ? InventoryLogKind.ARTIFACT_EQUIP
                        : InventoryLogKind.ARTIFACT_UNEQUIP,
                    delta: data.equipSlot.artifactId
                        ? {
                              artifactId: data.equipSlot.artifactId,
                              slot: data.equipSlot.slot,
                              swappedArtifactId: displaced,
                          }
                        : { artifactId: displaced, slot: data.equipSlot.slot },
                    note: null,
                },
            ]);
        }

        return inventory;
    });
}

export const inventoryUpdateOperation = defineCharacterOperation({
    name: 'inventory-update',
    action: 'update inventory',
    schema: updateInventorySchema,
    gate: dmCharacterGate((ctx, access) =>
        requireCharacterRecord(ctx.campaignId, ctx.characterId, {
            access,
            notFound: API_ERRORS.NOT_FOUND,
        })
    ),
    run: updateInventoryCore,
});

const update = characterHandler(inventoryUpdateOperation);

export const updateInventory = (
    request: Request,
    campaignId: string,
    characterId: string,
    actor?: Actor
) => update(request, campaignId, characterId, actor);
