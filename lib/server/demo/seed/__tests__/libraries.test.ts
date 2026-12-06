import { describe, expect, it, vi } from 'vitest';

import { removeUserCreatedRows } from '../libraries';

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
