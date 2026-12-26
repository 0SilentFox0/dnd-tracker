import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';

const locked = vi.fn();

vi.mock('@/lib/server/characters/lock', () => ({ lockCharacters: locked }));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: {} }));

const { recoverScaleDays } = await import('../scale-day');

const { editResourcesFor } = await import('../resources-handler');

const day = ScaleSchema.parse({
    id: 'illness',
    name: 'Illness',
    enabled: true,
    color: SCALE_COLORS[0],
    appliesTo: 'all',
    min: 0,
    max: 5,
    start: 0,
    visibleTo: 'allies',
    keep: 'always',
    recovery: [{ on: 'day', to: 1 }],
    fear: false,
    thresholds: [],
});

const rules: Ruleset = { ...DEFAULT_RULES, scales: { list: [day] } };

const tx = () => ({
    character: {
        findMany: vi.fn(async () => [{ id: 'a' }, { id: 'b' }]),
    },
    battleParticipant: {
        findMany: vi.fn(async () => [{ sourceId: 'b' }]),
    },
    $executeRaw: vi.fn(async () => 1),
});

describe('recoverScaleDays', () => {
    it('asks nothing when no scale recovers by days', async () => {
        const db = tx();

        await recoverScaleDays(db as never, 'c', DEFAULT_RULES, 3);
        await recoverScaleDays(db as never, 'c', rules, 0);

        expect(db.character.findMany).not.toHaveBeenCalled();
        expect(db.battleParticipant.findMany).not.toHaveBeenCalled();
    });

    it('writes the heroes outside a battle in one statement', async () => {
        const db = tx();

        locked.mockResolvedValue(
            new Map([['a', { id: 'a', resources: {}, characteristics: null }]])
        );

        await recoverScaleDays(db as never, 'c', rules, 3);

        expect(locked).toHaveBeenCalledWith(db, ['a'], 'c');
        expect(db.$executeRaw).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(db.$executeRaw.mock.calls[0])).toContain(
            '\\"illness\\":3'
        );
    });
});

describe('a player editing a scale', () => {
    it('is refused even on the own hero', async () => {
        const gate = {
            access: {
                userId: 'u',
                isDM: false,
                campaign: { maxLevel: 20, rules },
            },
            character: { id: 'a', campaignId: 'c', controlledBy: 'u' },
        };

        await expect(
            editResourcesFor(gate as never, { scales: { illness: 1 } })
        ).rejects.toMatchObject({ status: 403 });
    });
});
