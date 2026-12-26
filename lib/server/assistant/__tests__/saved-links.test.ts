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

import type { AssistantCaller, AssistantWriteAction } from '../types';

import { createContentActions } from '@/lib/server/assistant/actions/content/content';
import { importLinks } from '@/lib/server/assistant/actions/content/saved-links';
import { confirmationNotice } from '@/lib/server/assistant/execution/policy';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { tracksResource } from '@/lib/server/content/resources/tracks';
import type { Actor } from '@/lib/utils/api/access/actor';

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
        { id: 'u1', name: 'Goblin', slug: 'goblin' },
        { id: 'u2', name: 'Orc', slug: null },
    ]);
    h.find.mockImplementation(async (_actor: Actor, id: string) => ({
        id,
        avatar: id === 'u1' ? OLD : NEW,
    }));
});

const importRows = (
    rows: Array<Record<string, unknown>>,
    mode: 'create' | 'update' | 'skip' = 'update'
) =>
    importLinks(actor, 'content.import', { kind: 'units', body: { rows, mode } });

it('an import row is compared with the record it updates', async () => {
    expect(await importRows([{ name: ' goblin ', avatar: OLD }])).toEqual([]);
    expect(h.find).not.toHaveBeenCalledWith(actor, 'u2', expect.anything());
    expect(await importRows([{ name: 'Goblin', avatar: NEW }])).toEqual([NEW]);
});

it('a link another record holds is new for this one', async () => {
    expect(
        await importRows([
            { name: 'Goblin', avatar: OLD },
            { name: 'Orc', avatar: OLD },
        ])
    ).toEqual([OLD]);
    // the slug picks the record, the name of another one does not help
    expect(
        await importRows([{ slug: 'goblin', name: 'Orc', avatar: NEW }])
    ).toEqual([NEW]);
    expect(await importRows([{ name: 'Elf', avatar: OLD }])).toEqual([OLD]);
});

it('import rows that write nothing bring no links', async () => {
    const rows = [{ name: 'Goblin', avatar: NEW }];

    expect(await importRows(rows, 'skip')).toEqual([]);
    expect(await importRows(rows, 'create')).toEqual([]);
});

it('a link inside a JSON text cell is seen', async () => {
    expect(
        await importRows([
            {
                name: 'Goblin',
                description: String.raw`{"src":"\u0068ttps:\/\/new.example\/b.png"}`,
            },
        ])
    ).toEqual([NEW]);
});

it('a unit import only adds units, so the links of every added unit are new', async () => {
    const units = (rows: Array<Record<string, unknown>>) =>
        importLinks(actor, 'units.import', { body: { units: rows } });

    expect(await units([{ name: 'Goblin', avatar: NEW }])).toEqual([]);
    expect(await units([{ name: 'goblin', avatar: OLD }])).toEqual([OLD]);
    expect(
        await units([
            { name: 'Goblin', avatar: OLD },
            { name: 'Elf', avatar: OLD },
        ])
    ).toEqual([OLD]);
    expect(h.find).not.toHaveBeenCalled();
});

it('an import without links reads nothing', async () => {
    expect(await importRows([{ name: 'Goblin' }])).toEqual([]);
    expect(await importLinks(actor, 'rules.update', {})).toBeUndefined();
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
