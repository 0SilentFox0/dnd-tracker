import { describe, expect, it, vi } from 'vitest';

import { assertHeroesUnchanged } from '@/lib/server/battles/store/assert-heroes-unchanged';
import { BattleConflictError } from '@/lib/utils/battle/store/errors';

const hero = { columns: { sourceType: 'character', sourceId: 'c1' } };

const unit = { columns: { sourceType: 'unit', sourceId: 'u1' } };

const read = [{ id: 'c1', updatedAt: new Date('2026-01-01T10:00:00Z') }];

const db = (stored: string) => {
    const lock = vi.fn(async () => []);

    const findMany = vi.fn(async () => [
        { id: 'c1', updatedAt: new Date(stored) },
    ]);

    return { $queryRaw: lock, character: { findMany } };
};

const check = (tx: ReturnType<typeof db>, created: unknown[]) =>
    assertHeroesUnchanged(tx as never, read, created as never);

describe('a battle does not start over a sheet written after it was read', () => {
    it('locks the heroes and refuses a sheet that is no longer the read one', async () => {
        const tx = db('2026-01-01T10:00:01Z');

        await expect(check(tx, [hero, unit])).rejects.toBeInstanceOf(
            BattleConflictError
        );
        expect(tx.$queryRaw).toHaveBeenCalledOnce();
    });

    it('refuses a write stamped before the read and committed after it', async () => {
        await expect(
            check(db('2026-01-01T09:59:59Z'), [hero])
        ).rejects.toBeInstanceOf(BattleConflictError);
    });

    it('lets the same sheet through and asks nothing without heroes', async () => {
        await check(db('2026-01-01T10:00:00Z'), [hero]);

        const tx = db('2026-01-01T10:00:01Z');

        await check(tx, [unit]);
        expect(tx.$queryRaw).not.toHaveBeenCalled();
    });
});
