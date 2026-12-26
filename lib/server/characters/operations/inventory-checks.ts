import type { Prisma } from '@prisma/client';

import type { InventoryUpdate } from './inventory-schema';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ArtifactSlot } from '@/lib/constants/content/artifacts';
import { ContentError } from '@/lib/server/content/errors';
import { buildEquipped } from '@/lib/utils/artifacts/equipment';
import { fitsSecondHand } from '@/lib/utils/artifacts/off-hand';
import { findHolder, uniqueConflict } from '@/lib/utils/artifacts/ownership';
import { normalizeStash } from '@/lib/utils/inventory/items';
import { itemStatsFromRow } from '@/lib/utils/items/item-row';
import {
    isComposedRef,
    parseItemRef,
    refArtifactIds,
} from '@/lib/utils/items/ref';
import { resolveItemRow, uniqueChecker } from '@/lib/utils/items/resolve';
import { parseRules } from '@/lib/utils/rules/schema';
import type { EquippedItems } from '@/types/characters/inventory';

type Tx = Prisma.TransactionClient;

export type CurrentInventory = Awaited<
    ReturnType<Tx['characterInventory']['findUnique']>
>;

export function planEquipSlot(
    current: CurrentInventory,
    equipSlot: NonNullable<InventoryUpdate['equipSlot']>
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

export async function requireArtifactsInCampaign(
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

export async function checkSecondHand(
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
        if (!fitsSecondHand(shieldArtifact, rules))
            throw new ContentError(API_ERRORS.OFF_HAND_EQUIP, 422);
    }
}

export async function checkEquippedConflicts(
    tx: Tx,
    scope: {
        campaignId: string;
        characterId: string;
        rules: ReturnType<typeof parseRules>;
    },
    nextEquipped: EquippedItems,
    equipSlot: InventoryUpdate['equipSlot']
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
