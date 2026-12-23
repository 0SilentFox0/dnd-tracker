import type { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';

import { requireCharacterRecord } from '../access';
import {
    characterHandler,
    defineCharacterOperation,
    dmCharacterGate,
} from '../operation-runner';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    ARTIFACT_GRID_9,
    ArtifactSlot,
    ITEM_LIMITS,
} from '@/lib/constants/artifacts';
import { InventoryLogKind } from '@/lib/constants/inventory';
import { prisma } from '@/lib/db';
import { lockCampaignArtifacts } from '@/lib/server/artifacts/lock';
import { ContentError } from '@/lib/server/content/errors';
import { writeInventoryLog } from '@/lib/server/inventory/log';
import type { Actor } from '@/lib/utils/api/actor';
import { buildEquipped } from '@/lib/utils/artifacts/equipment';
import { canEquipOffHand } from '@/lib/utils/artifacts/off-hand';
import { findHolder, uniqueConflict } from '@/lib/utils/artifacts/ownership';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { boundedRecord } from '@/lib/utils/common/bounded-record';
import { normalizeStash } from '@/lib/utils/inventory/items';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import {
    isComposedRef,
    parseItemRef,
    refArtifactIds,
} from '@/lib/utils/items/ref';
import { resolveItemRow, uniqueChecker } from '@/lib/utils/items/resolve';
import { parseRules } from '@/lib/utils/rules/schema';
import type { EquippedItems, SpecialItem } from '@/types/inventory';

const id = z.string().max(100);

const itemRef = z.string().max(200);

/** Every key of `SpecialItem`; `normalizeItems` ignores any other */
const inventoryItemSchema = z.object({
    id: id.optional(),
    name: z.string().max(200),
    // a granted consumable copies the artifact description
    description: z.string().max(20000).optional(),
    quantity: z.number().max(ITEM_LIMITS.quantity).optional(),
    consumable: z.boolean().optional(),
    artifactId: itemRef.optional(),
    parameter: id.optional(),
    spellId: id.optional(),
    worthGp: z.number().max(1_000_000).optional(),
    ingredient: id.optional(),
}) satisfies z.ZodType<Partial<SpecialItem>>;

const inventoryItems = z.array(inventoryItemSchema).max(500);

const money = z.number().min(0).max(1_000_000_000);

export const updateInventorySchema = z.object({
    gold: money.optional(),
    silver: money.optional(),
    copper: money.optional(),
    equipped: boundedRecord(itemRef.optional(), 40).optional(),
    equipSlot: z
        .object({ slot: z.string().max(64), artifactId: itemRef.nullable() })
        .optional(),
    backpack: inventoryItems.optional(),
    items: inventoryItems.optional(),
});

type Gate = Exclude<
    Awaited<ReturnType<typeof requireCharacterRecord>>,
    NextResponse
>;

type Tx = Prisma.TransactionClient;

type Input = z.infer<typeof updateInventorySchema>;

type CurrentInventory = Awaited<
    ReturnType<Tx['characterInventory']['findUnique']>
>;

function planEquipSlot(
    current: CurrentInventory,
    equipSlot: NonNullable<Input['equipSlot']>
) {
    const equippedNow = (current?.equipped ?? {}) as EquippedItems;

    const occupant = equippedNow[equipSlot.slot] as string | undefined;

    const displaced =
        occupant && occupant !== equipSlot.artifactId ? occupant : undefined;

    if (displaced && normalizeStash(current?.stash).includes(displaced))
        throw new ContentError(API_ERRORS.ITEM_ALREADY_IN_STASH, 409);

    return {
        displaced,
        nextEquipped: buildEquipped(
            equippedNow,
            equipSlot.slot,
            equipSlot.artifactId
        ),
    };
}

async function requireArtifactsInCampaign(
    tx: Tx,
    campaignId: string,
    ref: string
) {
    const ids = [...new Set(refArtifactIds(ref))];

    const found = ids.length
        ? await tx.artifact.findMany({
              where: { id: { in: ids }, campaignId },
              select: { id: true },
          })
        : [];

    if (!ids.length || found.length !== ids.length)
        throw new ContentError(API_ERRORS.ARTIFACT_NOT_FOUND, 404);
}

async function checkOffHand(
    tx: Tx,
    scope: { campaignId: string; rules: ReturnType<typeof parseRules> },
    nextEquipped: EquippedItems | undefined,
    current: CurrentInventory
) {
    const { campaignId, rules } = scope;

    const shieldId = nextEquipped?.shield;

    if (
        typeof shieldId !== 'string' ||
        !shieldId ||
        shieldId === (current?.equipped as EquippedItems | undefined)?.shield
    )
        return;

    const shieldArtifact = await tx.artifact.findFirst({
        where: { id: parseItemRef(shieldId)?.baseId ?? shieldId, campaignId },
        select: { slot: true, bonuses: true, modifiers: true },
    });

    if (shieldArtifact && shieldArtifact.slot !== ArtifactSlot.SHIELD) {
        if (!canEquipOffHand(shieldArtifact, classesEnabled(rules)))
            throw new ContentError(API_ERRORS.OFF_HAND_EQUIP, 422);
    }
}

async function checkEquippedConflicts(
    tx: Tx,
    scope: {
        campaignId: string;
        characterId: string;
        rules: ReturnType<typeof parseRules>;
    },
    nextEquipped: EquippedItems,
    equipSlot: Input['equipSlot']
) {
    const { campaignId, characterId, rules } = scope;

    const ids = Object.values(nextEquipped).filter((v): v is string => !!v);

    // the legacy grid editor knows non-unique gear only for 5e item campaigns or composed refs: other campaigns keep one query-free check
    const rows =
        (rules.items.enabled ||
            ids.some(
                (ref) => isComposedRef(ref) || !!parseItemRef(ref)?.param
            )) &&
        ids.length > 0
            ? new Map(
                  (
                      await tx.artifact.findMany({
                          where: {
                              id: {
                                  in: [...new Set(ids.flatMap(refArtifactIds))],
                              },
                              campaignId,
                          },
                          select: {
                              id: true,
                              name: true,
                              slot: true,
                              modifiers: true,
                          },
                      })
                  ).map((r) => [r.id, r])
              )
            : null;

    const isUnique = rows ? uniqueChecker(rows) : undefined;

    if (uniqueConflict(ids, isUnique))
        throw new ContentError(API_ERRORS.ARTIFACT_ALREADY_EQUIPPED, 409);

    const checkIds = equipSlot
        ? equipSlot.artifactId
            ? [equipSlot.artifactId]
            : []
        : ids;

    if (
        rows &&
        checkIds.some((ref) => {
            const parsed = parseItemRef(ref);

            const owner =
                parsed && rows.get(parsed.propertyId ?? parsed.baseId);

            return (
                (!!parsed?.param ||
                    !!(owner && itemStatsFromRow(owner)?.parameter)) &&
                !resolveItemRow(ref, rows)
            );
        })
    )
        throw new ContentError(API_ERRORS.CHARACTER_ITEM_PARAM_INVALID, 422);

    if (checkIds.length > 0)
        await rejectIfHeldByOther(
            tx,
            { campaignId, characterId },
            checkIds,
            isUnique
        );
}

async function rejectIfHeldByOther(
    tx: Tx,
    scope: { campaignId: string; characterId: string },
    checkIds: string[],
    isUnique: ReturnType<typeof uniqueChecker> | undefined
) {
    const others = await tx.characterInventory.findMany({
        where: {
            character: { campaignId: scope.campaignId },
            characterId: { not: scope.characterId },
        },
        select: {
            characterId: true,
            equipped: true,
            stash: true,
            character: { select: { name: true } },
        },
    });

    const held = others.map((o) => ({
        characterId: o.characterId,
        equipped: o.equipped as EquippedItems,
        stash: normalizeStash(o.stash),
    }));

    for (const artifactId of checkIds) {
        const holderId = findHolder(held, artifactId, undefined, isUnique);

        if (holderId) {
            const holderName =
                others.find((o) => o.characterId === holderId)?.character
                    .name ?? '';

            throw new ContentError(
                API_ERRORS.ARTIFACT_HELD_BY_OTHER_DETAIL,
                409,
                undefined,
                { detail: holderName }
            );
        }
    }
}

function inventoryScalars(
    data: Input,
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

async function updateInventoryCore({ access, character }: Gate, data: Input) {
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

        await checkOffHand(tx, { campaignId, rules }, nextEquipped, current);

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
