import { describe, expect, it, vi } from 'vitest';

import { removeUserCreatedRows, spellClosure } from '../libraries';

describe('removeUserCreatedRows', () => {
    it('deletes characters outside the seeded set and all battle maps', async () => {
        const tx = {
            character: { deleteMany: vi.fn() },
            battleMap: { deleteMany: vi.fn() },
        };

        await removeUserCreatedRows(tx as never, 'c1', ['h1', 'h2']);

        expect(tx.character.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1', id: { notIn: ['h1', 'h2'] } },
        });
        expect(tx.battleMap.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
        });
    });
});

describe('spellClosure', () => {
    const spells = [
        { id: 'a', name: 'Shield', spellEffects: [{ spellIds: ['b'] }] },
        { id: 'b', name: 'Shield effect', next: 'c' },
        { id: 'c', name: 'Deep' },
        { id: 'd', name: 'Unrelated' },
    ];

    it('adds spells referenced transitively and leaves the rest out', () => {
        expect(spellClosure(spells, new Set(['a']))).toEqual(
            new Set(['a', 'b', 'c'])
        );
    });

    it('keeps seed ids missing from the list and ignores non-spell strings', () => {
        expect(spellClosure(spells, new Set(['d', 'x']))).toEqual(
            new Set(['d', 'x'])
        );
    });
});
