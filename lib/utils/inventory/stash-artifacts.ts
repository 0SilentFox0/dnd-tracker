import {
    fail,
    type ItemsCtx,
    type Of,
    ok,
    type StashCtx,
    StashError,
    type StashResult,
} from './stash-result';

import { InventoryLogKind } from '@/lib/constants/characters/inventory';
import {
    ARTIFACT_GRID_9,
    ITEM_LIMITS,
} from '@/lib/constants/content/artifacts';
import { buildEquipped } from '@/lib/utils/artifacts/equipment';
import { isComposedRef } from '@/lib/utils/items/ref';
import { heldRefs, pruneAttuned } from '@/lib/utils/items/resolve';
import type { StashState } from '@/types/characters/inventory';

const named = (ref: string, name?: string) =>
    name && isComposedRef(ref) ? { artifactName: name } : {};

const keepAttuned = (
    s: StashState,
    next: StashState,
    keep: (ref: string) => boolean
): StashState =>
    s.attuned ? { ...next, attuned: s.attuned.filter(keep) } : next;

export function stashAction(s: StashState, a: Of<'stash'>): StashResult {
    if (!ARTIFACT_GRID_9.some((c) => c.key === a.slot))
        return fail(StashError.UNKNOWN_SLOT);

    const id = s.equipped[a.slot];

    if (!id) return fail(StashError.SLOT_EMPTY);

    if (s.stash.includes(id)) return fail(StashError.ALREADY_IN_STASH);

    const equipped = buildEquipped(s.equipped, a.slot, null);

    return ok(
        keepAttuned(
            s,
            { ...s, equipped, stash: [...s.stash, id] },
            (r) => r !== id || Object.values(equipped).includes(id)
        ),
        InventoryLogKind.ARTIFACT_STASH,
        { artifactId: id, slot: a.slot }
    );
}

export function equipAction(
    s: StashState,
    a: Of<'equip'>,
    ctx: Pick<StashCtx, 'artifactSlotType' | 'secondHand'>
): StashResult {
    if (!s.stash.includes(a.artifactId)) return fail(StashError.NOT_IN_STASH);

    const cell =
        a.slot === 'shield'
            ? ctx.secondHand && ARTIFACT_GRID_9.find((c) => c.key === a.slot)
            : ARTIFACT_GRID_9.find((c) => c.slotType === ctx.artifactSlotType);

    if (!cell) return fail(StashError.NO_SLOT_FOR_ARTIFACT);

    const occupant = s.equipped[cell.key];

    if (occupant && occupant !== a.artifactId && s.stash.includes(occupant))
        return fail(StashError.ALREADY_IN_STASH);

    const stash = s.stash.filter((id) => id !== a.artifactId);

    return ok(
        {
            ...s,
            equipped: buildEquipped(s.equipped, cell.key, a.artifactId),
            stash: occupant ? [...stash, occupant] : stash,
        },
        InventoryLogKind.ARTIFACT_EQUIP,
        {
            artifactId: a.artifactId,
            slot: cell.key,
            ...(occupant ? { swappedArtifactId: occupant } : {}),
        }
    );
}

export function grantAction(
    s: StashState,
    a: Of<'grant'>,
    ctx: Pick<StashCtx, 'grant' | 'newItemId'>
): StashResult {
    const plan = ctx.grant;

    if (plan?.kind === 'consumable') {
        const existing = s.items.find(
            (i) =>
                i.artifactId === plan.artifactId &&
                i.parameter === plan.parameter &&
                i.spellId === plan.spellId
        );

        const items = existing
            ? s.items.map((i) =>
                  i === existing
                      ? {
                            ...i,
                            quantity: Math.min(
                                ITEM_LIMITS.quantity,
                                i.quantity + plan.quantity
                            ),
                        }
                      : i
              )
            : [
                  ...s.items,
                  {
                      id: ctx.newItemId,
                      name: plan.name,
                      ...(plan.description && {
                          description: plan.description,
                      }),
                      quantity: plan.quantity,
                      consumable: true,
                      artifactId: plan.artifactId,
                      ...(plan.parameter && { parameter: plan.parameter }),
                      ...(plan.spellId && { spellId: plan.spellId }),
                  },
              ];

        return ok({ ...s, items }, InventoryLogKind.ITEM_ADD, {
            item: plan.name,
            qty: plan.quantity,
            artifactId: plan.artifactId,
            ...(plan.parameter && { parameter: plan.parameter }),
        });
    }

    const ref = plan?.ref ?? a.artifactId;

    if (plan && s.stash.includes(ref)) return fail(StashError.ALREADY_IN_STASH);

    return ok(
        { ...s, stash: [...s.stash, ref] },
        InventoryLogKind.ARTIFACT_GRANT,
        { artifactId: ref, ...named(ref, plan?.name) }
    );
}

export function revokeAction(s: StashState, a: Of<'revoke'>): StashResult {
    if (!s.stash.includes(a.artifactId)) return fail(StashError.NOT_IN_STASH);

    const next = { ...s, stash: s.stash.filter((id) => id !== a.artifactId) };

    return ok(
        s.attuned ? { ...next, attuned: pruneAttuned(s.attuned, next) } : next,
        InventoryLogKind.ARTIFACT_REVOKE,
        { artifactId: a.artifactId }
    );
}

export function attuneAction(
    s: StashState,
    a: Of<'attune'>,
    ctx: ItemsCtx
): StashResult {
    if (!ctx.items?.enabled) return fail(StashError.ITEMS_DISABLED);

    if (!heldRefs(s).includes(a.ref)) return fail(StashError.ITEM_NOT_HELD);

    if (!ctx.items.attunable) return fail(StashError.ATTUNEMENT_NOT_REQUIRED);

    const attuned = s.attuned ?? [];

    if (attuned.includes(a.ref)) return fail(StashError.ALREADY_ATTUNED);

    if (attuned.length >= ctx.items.limit)
        return fail(StashError.ATTUNEMENT_LIMIT);

    return ok(
        { ...s, attuned: [...attuned, a.ref] },
        InventoryLogKind.ITEM_ATTUNE,
        { artifactId: a.ref, ...named(a.ref, ctx.name) }
    );
}

export function unattuneAction(
    s: StashState,
    a: Of<'unattune'>,
    ctx: ItemsCtx
): StashResult {
    if (!ctx.items?.enabled) return fail(StashError.ITEMS_DISABLED);

    if (!(s.attuned ?? []).includes(a.ref))
        return fail(StashError.ITEM_NOT_ATTUNED);

    return ok(
        { ...s, attuned: (s.attuned ?? []).filter((r) => r !== a.ref) },
        InventoryLogKind.ITEM_UNATTUNE,
        { artifactId: a.ref, ...named(a.ref, ctx.name) }
    );
}
