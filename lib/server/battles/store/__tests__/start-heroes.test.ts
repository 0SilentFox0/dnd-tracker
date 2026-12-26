import { describe, expect, it, vi } from 'vitest';

import { assertHeroesUnchanged } from '@/lib/server/battles/store/assert-heroes-unchanged';
import { BattleConflictError } from '@/lib/utils/battle/store/errors';

const readAt = new Date('2026-01-01T10:00:00Z');

const hero = { columns: { sourceType: 'character', sourceId: 'c1' } };

const unit = { columns: { sourceType: 'unit', sourceId: 'u1' } };

const db = (writtenAt: string) => {
    const lock = vi.fn(async () => []);

    const findFirst = vi.fn(async ({ where }) =>
        new Date(writtenAt) >= where.updatedAt.gte ? { id: 'c1' } : null
    );

    return { $queryRaw: lock, character: { findFirst } };
};

const check = (tx: ReturnType<typeof db>, created: unknown[]) =>
    assertHeroesUnchanged(tx as never, readAt, created as never);

describe('a battle does not start over a sheet written after it was read', () => {
    it('locks the heroes and refuses the newer sheet', async () => {
        const tx = db('2026-01-01T10:00:01Z');

        await expect(check(tx, [hero, unit])).rejects.toBeInstanceOf(
            BattleConflictError
        );
        expect(tx.$queryRaw).toHaveBeenCalledOnce();
    });

    it('lets an older sheet through and asks nothing without heroes', async () => {
        await check(db('2026-01-01T09:00:00Z'), [hero]);

        const tx = db('2026-01-01T10:00:01Z');

        await check(tx, [unit]);
        expect(tx.$queryRaw).not.toHaveBeenCalled();
    });
});
