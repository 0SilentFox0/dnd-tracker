import { gainCoins, spendCoins } from './money';
import {
    attuneAction,
    equipAction,
    grantAction,
    revokeAction,
    stashAction,
    unattuneAction,
} from './stash-artifacts';
import {
    fail,
    type ItemFields,
    type Of,
    ok,
    type StashAction,
    type StashCtx,
    StashError,
    type StashResult,
} from './stash-result';

import { InventoryLogKind } from '@/lib/constants/characters/inventory';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    Purse,
    SpecialItem,
    StashState,
} from '@/types/characters/inventory';

const INT4_MAX = 2_147_483_647;

const MAX_QUANTITY = 9999;

const overflows = (p: Purse) =>
    p.gp > INT4_MAX || p.sp > INT4_MAX || p.cp > INT4_MAX;

const diff = (a: Purse, b: Purse) => ({
    gp: b.gp - a.gp,
    sp: b.sp - a.sp,
    cp: b.cp - a.cp,
});

const itemFields = ({
    name,
    description,
    quantity,
    consumable,
    parameter,
    spellId,
    worthGp,
    ingredient,
}: ItemFields) => ({
    name,
    ...(description ? { description } : {}),
    quantity,
    consumable,
    ...(parameter && { parameter }),
    ...(spellId && { spellId }),
    ...(worthGp !== undefined && { worthGp }),
    ...(ingredient && { ingredient }),
});

function spendAction(
    s: StashState,
    a: Of<'spend'>,
    ctx: Pick<StashCtx, 'coinValue'>
): StashResult {
    const purse = spendCoins(s.purse, a.amount, a.coin, ctx.coinValue);

    if (!purse) return fail(StashError.NOT_ENOUGH_MONEY);

    return overflows(purse)
        ? fail(StashError.MONEY_OVERFLOW)
        : ok(
              { ...s, purse },
              InventoryLogKind.MONEY_SPEND,
              diff(s.purse, purse),
              a.note
          );
}

function gainAction(s: StashState, a: Of<'gain'>): StashResult {
    const purse = gainCoins(s.purse, a.amount, a.coin);

    if (overflows(purse)) return fail(StashError.MONEY_OVERFLOW);

    return ok(
        { ...s, purse },
        InventoryLogKind.MONEY_GAIN,
        diff(s.purse, purse),
        a.note ?? null
    );
}

function setMoneyAction(s: StashState, a: Of<'setMoney'>): StashResult {
    const purse = {
        gp: a.gp ?? s.purse.gp,
        sp: a.sp ?? s.purse.sp,
        cp: a.cp ?? s.purse.cp,
    };

    return ok(
        { ...s, purse },
        InventoryLogKind.MONEY_SET,
        diff(s.purse, purse)
    );
}

function addItemAction(
    s: StashState,
    a: Of<'addItem'>,
    ctx: Pick<StashCtx, 'newItemId'>
): StashResult {
    const item: SpecialItem = { id: ctx.newItemId, ...itemFields(a) };

    return ok({ ...s, items: [...s.items, item] }, InventoryLogKind.ITEM_ADD, {
        item: item.name,
        qty: item.quantity,
    });
}

function editItemAction(
    s: StashState,
    a: Of<'editItem'>,
    ctx: Pick<StashCtx, 'isDM'>
): StashResult {
    const stored = s.items.find((i) => i.id === a.itemId);

    if (!stored) return fail(StashError.ITEM_NOT_FOUND);

    const quantity =
        a.quantityChange === undefined
            ? (a.quantity ?? stored.quantity)
            : clamp(stored.quantity + a.quantityChange, 1, MAX_QUANTITY);

    const next: SpecialItem = {
        id: stored.id,
        ...itemFields({
            name: a.name ?? stored.name,
            description: a.description ?? stored.description,
            quantity,
            consumable: a.consumable ?? stored.consumable,
            worthGp:
                a.worthGp === undefined
                    ? stored.worthGp
                    : (a.worthGp ?? undefined),
            ingredient:
                a.ingredient === undefined
                    ? stored.ingredient
                    : (a.ingredient ?? undefined),
            parameter: stored.parameter,
            spellId: stored.spellId,
        }),
        // a player may not raise a DM-granted (mechanical) consumable: raising it unlinks the item
        ...(stored.artifactId &&
            (ctx.isDM !== false || quantity <= stored.quantity) && {
                artifactId: stored.artifactId,
            }),
    };

    return ok(
        { ...s, items: s.items.map((i) => (i.id === next.id ? next : i)) },
        InventoryLogKind.ITEM_EDIT,
        { item: next.name, qty: next.quantity }
    );
}

function consumeItemAction(s: StashState, a: Of<'useItem'>): StashResult {
    const item = s.items.find((i) => i.id === a.itemId);

    if (!item?.consumable) return fail(StashError.ITEM_NOT_FOUND);

    const items =
        item.quantity > 1
            ? s.items.map((i) =>
                  i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i
              )
            : s.items.filter((i) => i.id !== item.id);

    return ok({ ...s, items }, InventoryLogKind.ITEM_USE, {
        item: item.name,
        qty: -1,
    });
}

function removeItemAction(s: StashState, a: Of<'removeItem'>): StashResult {
    const item = s.items.find((i) => i.id === a.itemId);

    if (!item) return fail(StashError.ITEM_NOT_FOUND);

    return ok(
        { ...s, items: s.items.filter((i) => i.id !== item.id) },
        InventoryLogKind.ITEM_REMOVE,
        { item: item.name, qty: -item.quantity }
    );
}

export function applyStashAction(
    s: StashState,
    a: StashAction,
    ctx: StashCtx
): StashResult {
    switch (a.action) {
        case 'spend':
            return spendAction(s, a, ctx);
        case 'gain':
            return gainAction(s, a);
        case 'setMoney':
            return setMoneyAction(s, a);
        case 'addItem':
            return addItemAction(s, a, ctx);
        case 'editItem':
            return editItemAction(s, a, ctx);
        case 'useItem':
            return consumeItemAction(s, a);
        case 'removeItem':
            return removeItemAction(s, a);
        case 'stash':
            return stashAction(s, a);
        case 'equip':
            return equipAction(s, a, ctx);
        case 'grant':
            return grantAction(s, a, ctx);
        case 'revoke':
            return revokeAction(s, a);
        case 'attune':
            return attuneAction(s, a, ctx);
        case 'unattune':
            return unattuneAction(s, a, ctx);
    }
}
