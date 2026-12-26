import { describe, expect, it } from 'vitest';

import { StashError } from '../stash-result';

import { applyStashAction } from '@/lib/utils/inventory/stash-actions';
import type { StashState } from '@/types/characters/inventory';

const state = (): StashState => ({
    equipped: { shield: 'buckler', weapon: 'sword' },
    stash: ['dagger'],
    items: [],
    purse: { gp: 0, sp: 0, cp: 0 },
});

const ctx = (secondHand: boolean) => ({
    newItemId: 'n',
    artifactSlotType: 'weapon',
    secondHand,
});

const equip = {
    action: 'equip',
    artifactId: 'dagger',
    slot: 'shield',
} as const;

describe('stash equip into shield cell', () => {
    it('a second weapon takes the shield cell, the shield returns to the stash', () => {
        const r = applyStashAction(state(), equip, ctx(true));

        expect(r.ok && r.state.equipped).toEqual({
            shield: 'dagger',
            weapon: 'sword',
        });
        expect(r.ok && r.state.stash).toEqual(['buckler']);
        expect(r.ok && r.log.delta).toEqual({
            artifactId: 'dagger',
            slot: 'shield',
            swappedArtifactId: 'buckler',
        });
    });

    it('a weapon that does not fit the second hand is refused', () => {
        expect(applyStashAction(state(), equip, ctx(false))).toEqual({
            ok: false,
            error: StashError.NO_SLOT_FOR_ARTIFACT,
        });
    });

    it('without a slot it goes to the weapon cell', () => {
        const r = applyStashAction(
            state(),
            { action: 'equip', artifactId: 'dagger' },
            ctx(true)
        );

        expect(r.ok && r.state.equipped.weapon).toBe('dagger');
    });
});
