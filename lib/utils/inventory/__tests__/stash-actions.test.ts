import { describe, expect, it } from 'vitest';

import { StashError } from '../stash-result';

import { applyStashAction } from '@/lib/utils/inventory/stash-actions';
import type { StashState } from '@/types/characters/inventory';

const base = (): StashState => ({
    equipped: { weapon: 'sword' },
    stash: ['ring-a'],
    items: [{ id: 'p1', name: 'Зілля', quantity: 2, consumable: true }],
    purse: { gp: 10, sp: 0, cp: 0 },
});

const ctx = { newItemId: 'new-1' };

describe('applyStashAction with a 12/20 table', () => {
    const coinValue = { gp: 240, sp: 12, cp: 1 };

    it('spend uses the system coin table', () => {
        const r = applyStashAction(
            { ...base(), purse: { gp: 1, sp: 0, cp: 0 } },
            { action: 'spend', amount: 5, coin: 'sp', note: 'x' },
            { ...ctx, coinValue }
        );

        expect(r.ok && r.state.purse).toEqual({ gp: 0, sp: 15, cp: 0 });
    });

    it('the default table would see 1 gp as 100', () => {
        expect(
            applyStashAction(
                { ...base(), purse: { gp: 1, sp: 0, cp: 0 } },
                { action: 'spend', amount: 5, coin: 'sp', note: 'x' },
                ctx
            )
        ).toMatchObject({
            ok: true,
            state: { purse: { gp: 0, sp: 5, cp: 0 } },
        });
    });
});

describe('applyStashAction', () => {
    it('editItem keeps what it was not given and counts the quantity from the stored one', () => {
        const state = base();

        state.items = [
            {
                id: 'p1',
                name: 'Potion',
                quantity: 2,
                consumable: true,
                artifactId: 'a1',
                worthGp: 5,
            },
        ];

        const r = applyStashAction(
            state,
            {
                action: 'editItem',
                itemId: 'p1',
                description: 'red',
                quantityChange: -1,
            },
            { ...ctx, isDM: false }
        );

        expect(r.ok && r.state.items).toEqual([
            {
                id: 'p1',
                name: 'Potion',
                description: 'red',
                quantity: 1,
                consumable: true,
                artifactId: 'a1',
                worthGp: 5,
            },
        ]);
        expect(r.ok && r.log.delta).toEqual({ item: 'Potion', qty: 1 });
    });

    it('editItem clears a value and unlinks a consumable a player raised', () => {
        const state = base();

        state.items = [
            {
                id: 'p1',
                name: 'Potion',
                quantity: 2,
                consumable: true,
                artifactId: 'a1',
                worthGp: 5,
                ingredient: 'salt',
            },
        ];

        const r = applyStashAction(
            state,
            {
                action: 'editItem',
                itemId: 'p1',
                worthGp: null,
                ingredient: null,
                quantityChange: 3,
            },
            { ...ctx, isDM: false }
        );

        expect(r.ok && r.state.items).toEqual([
            { id: 'p1', name: 'Potion', quantity: 5, consumable: true },
        ]);
    });

    it('setMoney keeps the coins it was not given', () => {
        const r = applyStashAction(
            { ...base(), purse: { gp: 4, sp: 2, cp: 9 } },
            { action: 'setMoney', sp: 7 },
            ctx
        );

        expect(r.ok && r.state.purse).toEqual({ gp: 4, sp: 7, cp: 9 });
    });

    it('spend deducts and logs negative delta with note', () => {
        const r = applyStashAction(
            base(),
            { action: 'spend', amount: 3, coin: 'gp', note: 'човен' },
            ctx
        );

        expect(r.ok && r.state.purse).toEqual({ gp: 7, sp: 0, cp: 0 });
        expect(r.ok && r.log).toEqual({
            kind: 'money_spend',
            delta: { gp: -3, sp: 0, cp: 0 },
            note: 'човен',
        });
    });

    it('spend over balance fails', () => {
        expect(
            applyStashAction(
                base(),
                { action: 'spend', amount: 11, coin: 'gp', note: 'x' },
                ctx
            )
        ).toEqual({
            ok: false,
            error: StashError.NOT_ENOUGH_MONEY,
        });
    });

    it('useItem decrements and removes at zero', () => {
        const once = applyStashAction(
            base(),
            { action: 'useItem', itemId: 'p1' },
            ctx
        );

        expect(once.ok && once.state.items[0].quantity).toBe(1);

        const twice = once.ok
            ? applyStashAction(
                  once.state,
                  { action: 'useItem', itemId: 'p1' },
                  ctx
              )
            : once;

        expect(twice.ok && twice.state.items).toEqual([]);
        expect(twice.ok && twice.log.kind).toBe('item_use');
    });

    it('addItem uses ctx.newItemId', () => {
        const r = applyStashAction(
            base(),
            { action: 'addItem', name: 'Ключ', quantity: 1, consumable: false },
            ctx
        );

        expect(r.ok && r.state.items.at(-1)).toEqual({
            id: 'new-1',
            name: 'Ключ',
            quantity: 1,
            consumable: false,
        });
    });

    it('stash moves equipped slot to stash', () => {
        const r = applyStashAction(
            base(),
            { action: 'stash', slot: 'weapon' },
            ctx
        );

        expect(r.ok && r.state.equipped).toEqual({});
        expect(r.ok && r.state.stash).toEqual(['ring-a', 'sword']);
    });

    it('equip puts artifact in its grid cell and swaps occupant into stash', () => {
        const s = { ...base(), equipped: { ring1: 'ring-old' } };

        const r = applyStashAction(
            s,
            { action: 'equip', artifactId: 'ring-a' },
            { ...ctx, artifactSlotType: 'ring' }
        );

        expect(r.ok && r.state.equipped).toEqual({ ring1: 'ring-a' });
        expect(r.ok && r.state.stash).toEqual(['ring-old']);
    });

    it('equip of ITEM-slot artifact fails', () => {
        expect(
            applyStashAction(
                base(),
                { action: 'equip', artifactId: 'ring-a' },
                { ...ctx, artifactSlotType: 'item' }
            )
        ).toEqual({
            ok: false,
            error: StashError.NO_SLOT_FOR_ARTIFACT,
        });
    });

    it('grant appends, revoke removes', () => {
        const g = applyStashAction(
            base(),
            { action: 'grant', artifactId: 'amulet' },
            ctx
        );

        expect(g.ok && g.state.stash).toEqual(['ring-a', 'amulet']);

        const r = applyStashAction(
            base(),
            { action: 'revoke', artifactId: 'ring-a' },
            ctx
        );

        expect(r.ok && r.state.stash).toEqual([]);
    });
});
