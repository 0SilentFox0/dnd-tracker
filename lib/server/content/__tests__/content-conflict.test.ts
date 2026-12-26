import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/server/content/kind-active', () => ({
    isKindActive: async () => true,
    assertKindActive: async () => undefined,
}));
vi.mock('@/lib/cache/tags', () => ({ invalidateReference: vi.fn() }));
vi.mock('@/lib/db', () => ({
    prisma: {
        $transaction: async (callback: (tx: object) => unknown) =>
            callback({
                $queryRaw: async () => [{ id: 'c1' }],
                campaign: { update: async () => ({ contentVersion: 1 }) },
            }),
    },
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { defineResource } from '@/lib/server/content/define-resource';
import { ContentError } from '@/lib/server/content/errors';
import { updateContent } from '@/lib/server/content/service';
import { editPatch } from '@/lib/utils/content/edit-patch';

type Row = { id: string; name: string; die: number; text: string };

let row: Row;

const thing = defineResource<Row, Row, Partial<Row>>({
    kind: 'units',
    listFields: [],
    idParam: 'thingId',
    label: 'Thing',
    description: '',
    path: '/things',
    schemas: {
        create: z.object({
            id: z.string(),
            name: z.string(),
            die: z.number(),
            text: z.string(),
        }),
        update: z.object({
            name: z.string().optional(),
            die: z.number().optional(),
            text: z.string().optional(),
        }),
    },
    access: { list: 'member', item: 'member' },
    invalidates: [],
    notFound: 'none',
    list: async () => [row],
    find: async () => row,
    create: async (_a, input) => input,
    update: async (_a, existing, input) => (row = { ...existing, ...input }),
    remove: async () => undefined,
});

const actor = {
    campaignId: 'c1',
    userId: 'u1',
    isDM: true,
    via: 'session' as const,
    scopes: null,
};

const seed: Row = { id: 'a', name: 'Fighter', die: 8, text: 'old' };

const edit = (after: Row) => editPatch({ before: seed, after, stored: seed });

const save = (body: unknown) => updateContent(thing, actor, 'a', body);

const conflictOf = async (p: Promise<unknown>) => {
    const error = await p.then(
        () => null,
        (e: unknown) => e
    );

    expect(error).toBeInstanceOf(ContentError);
    expect(error).toMatchObject({
        status: 409,
        message: API_ERRORS.CONTENT_CHANGED,
    });

    return (error as ContentError).issues as { path: string[] }[];
};

describe('a content save over a change made elsewhere', () => {
    beforeEach(() => {
        row = { ...seed };
    });

    it('sends only the changed fields, so another field changed meanwhile stays', async () => {
        row.die = 12;

        await save(edit({ ...seed, text: 'new' }));

        expect(row).toEqual({ ...seed, die: 12, text: 'new' });
    });

    it('refuses a field changed on both sides and writes nothing', async () => {
        row.die = 12;

        const issues = await conflictOf(
            save(edit({ ...seed, die: 10, text: 'new' }))
        );

        expect(issues.map((i) => i.path[0])).toEqual(['die']);
        expect(row).toEqual({ ...seed, die: 12 });
    });

    it('takes a value the other side already stored', async () => {
        row.die = 10;

        await save(edit({ ...seed, die: 10 }));

        expect(row.die).toBe(10);
    });

    it('refuses before the files of the edit are stored', async () => {
        const prepareUpdate = vi.fn(async (_a, _row, input) => input);

        row.die = 12;

        await conflictOf(
            updateContent(
                { ...thing, prepareUpdate },
                actor,
                'a',
                edit({ ...seed, die: 10 })
            )
        );

        expect(prepareUpdate).not.toHaveBeenCalled();
    });

    it('keeps the old behaviour for a body without a base', async () => {
        row.die = 12;

        await save({ die: 8, text: 'new' });

        expect(row).toEqual({ ...seed, die: 8, text: 'new' });
    });
});
