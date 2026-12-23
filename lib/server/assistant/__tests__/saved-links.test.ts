import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

const h = vi.hoisted(() => ({
    keys: vi.fn(),
    find: vi.fn(),
}));

vi.mock('@/lib/server/content/import/slug', async (original) => ({
    ...(await original<object>()),
    loadKeys: h.keys,
}));
vi.mock('@/lib/server/content/resources', async (original) => {
    const actual =
        await original<typeof import('@/lib/server/content/resources')>();

    return {
        ...actual,
        CONTENT_RESOURCES: {
            ...actual.CONTENT_RESOURCES,
            units: { ...actual.CONTENT_RESOURCES.units, find: h.find },
        },
    };
});

import { createContentActions } from '../actions/content';
import { importedLinks } from '../actions/saved-links';
import { confirmationNotice } from '../policy';
import type { AssistantCaller, AssistantWriteAction } from '../types';

import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { tracksResource } from '@/lib/server/content/resources/tracks';
import type { Actor } from '@/lib/utils/api/actor';

const OLD = 'https://old.example/a.png';

const NEW = 'https://new.example/b.png';

const actor: Actor = {
    campaignId: 'campaign',
    userId: 'dm',
    isDM: true,
    via: 'session',
    scopes: null,
};

const caller: AssistantCaller = {
    actor,
    channel: 'chat',
    tokenId: null,
    threadId: 'thread',
    locale: 'en',
};

beforeEach(() => {
    vi.clearAllMocks();
    h.keys.mockResolvedValue([
        { id: 'u1', name: 'Goblin', slug: null },
        { id: 'u2', name: 'Orc', slug: null },
    ]);
    h.find.mockImplementation(async (_actor: Actor, id: string) => ({
        id,
        avatar: id === 'u1' ? OLD : NEW,
    }));
});

it('an import compares its links with the records it updates by name', async () => {
    const input = { body: { units: [{ name: ' goblin ', avatar: OLD }] } };

    expect(await importedLinks(actor, 'units.import', input)).toEqual([OLD]);
    expect(
        await importedLinks(actor, 'content.import', {
            kind: 'units',
            body: { rows: input.body.units },
        })
    ).toEqual([OLD]);
    expect(h.find).not.toHaveBeenCalledWith(actor, 'u2', expect.anything());
});

it('an import without links reads nothing', async () => {
    expect(
        await importedLinks(actor, 'units.import', {
            body: { units: [{ name: 'Goblin' }] },
        })
    ).toEqual([]);
    expect(await importedLinks(actor, 'rules.update', {})).toEqual([]);
    expect(h.keys).not.toHaveBeenCalled();
});

async function reasonsOf(
    resource: Partial<AnyContentResource>,
    row: Record<string, unknown>,
    patch: Record<string, unknown>
) {
    const action = createContentActions({
        resources: {
            units: {
                kind: 'units',
                label: 'Unit',
                description: '',
                listFields: [],
                access: { list: 'dm', item: 'dm' },
                invalidates: [],
                schemas: { create: z.any(), update: z.looseObject({}) },
                find: async () => row,
                ...resource,
            } as unknown as AnyContentResource,
        },
        guard: async (_id, run) => run(),
        snapshot: async () => ({}),
    }).find((a) => a.id === 'content.units.update') as AssistantWriteAction;

    const input = { id: 'u1', patch };

    return confirmationNotice(
        action,
        await action.prepare(caller, input),
        input
    ).reasons;
}

it('a record keeps its link even when the body nests it differently', async () => {
    const row = { id: 'u1', icon: OLD };

    expect(await reasonsOf({}, row, { basicInfo: { icon: OLD } })).toEqual([]);
    expect(await reasonsOf({}, row, { basicInfo: { icon: NEW } })).toEqual([
        'new-link',
    ]);
});

it('a track saved as a YouTube id recognizes its own video', async () => {
    const row = { id: 't', kind: 'youtube', url: null, youtubeId: 'dQw4w9WgXcQ' };

    const { linksOf } = tracksResource;

    expect(
        await reasonsOf({ linksOf }, row, {
            url: 'https://youtu.be/dQw4w9WgXcQ',
        })
    ).toEqual([]);
    expect(
        await reasonsOf({ linksOf }, row, {
            url: 'https://youtu.be/aaaaaaaaaaa',
        })
    ).toEqual(['new-link']);
});
