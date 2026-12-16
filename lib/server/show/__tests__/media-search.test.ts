import { beforeEach, describe, expect, it, vi } from 'vitest';

import { lookupShowMedia, searchShowMedia } from '../media-search';

import { ACTIVE_CHARACTER } from '@/lib/constants/characters';

const db = vi.hoisted(() => ({
    character: { findMany: vi.fn(), findFirst: vi.fn() },
    unit: { findMany: vi.fn(), findFirst: vi.fn() },
    artifact: { findMany: vi.fn(), findFirst: vi.fn() },
    acquaintance: { findMany: vi.fn(), findFirst: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('server-only', () => ({}));

describe('show media search', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        for (const m of Object.values(db)) {
            m.findMany.mockResolvedValue([]);
            m.findFirst.mockResolvedValue(null);
        }
    });

    it('scopes every query to the campaign, requires an image, caps rows', async () => {
        await searchShowMedia('c1', 'ab');

        const fields = {
            character: 'avatar',
            unit: 'avatar',
            artifact: 'icon',
            acquaintance: 'avatarUrl',
        } as const;

        for (const [model, field] of Object.entries(fields)) {
            const args = db[model as keyof typeof db].findMany.mock.calls[0][0];

            expect(args.where).toMatchObject({
                campaignId: 'c1',
                [field]: { not: null },
                NOT: { [field]: '' },
                name: { contains: 'ab', mode: 'insensitive' },
            });
            expect(args.take).toBe(12);
            expect(args.orderBy).toEqual({ name: 'asc' });
        }

        expect(db.character.findMany.mock.calls[0][0].where).toMatchObject(
            ACTIVE_CHARACTER
        );
    });

    it('maps image fields and drops blank urls', async () => {
        db.character.findMany.mockResolvedValue([
            { id: 'h', name: 'Hero', avatar: 'a.png' },
            { id: 'b', name: 'Blank', avatar: '  ' },
        ]);
        db.artifact.findMany.mockResolvedValue([
            { id: 'r', name: 'Ring', icon: 'r.png' },
        ]);
        db.acquaintance.findMany.mockResolvedValue([
            { id: 'q', name: 'Bob', avatarUrl: 'q.png' },
        ]);
        db.unit.findMany.mockResolvedValue([
            { id: 'u', name: 'Imp', avatar: 'u.png' },
        ]);

        expect(await searchShowMedia('c1', '')).toEqual([
            { type: 'character', id: 'h', label: 'Hero', imageUrl: 'a.png' },
            { type: 'unit', id: 'u', label: 'Imp', imageUrl: 'u.png' },
            { type: 'artifact', id: 'r', label: 'Ring', imageUrl: 'r.png' },
            { type: 'acquaintance', id: 'q', label: 'Bob', imageUrl: 'q.png' },
        ]);
        expect(db.unit.findMany.mock.calls[0][0].where.name).toBeUndefined();
    });

    it('looks up inside the campaign only', async () => {
        expect(
            await lookupShowMedia('c1', { type: 'unit', id: 'u1' })
        ).toBeNull();
        expect(db.unit.findFirst.mock.calls[0][0].where).toEqual({
            id: 'u1',
            campaignId: 'c1',
        });

        db.artifact.findFirst.mockResolvedValue({
            id: 'r',
            name: 'Ring',
            icon: 'new.png',
        });

        expect(
            await lookupShowMedia('c1', { type: 'artifact', id: 'r' })
        ).toEqual({
            type: 'artifact',
            id: 'r',
            label: 'Ring',
            imageUrl: 'new.png',
        });
    });
});
