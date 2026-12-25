import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => auth);

const svc = vi.hoisted(() => ({
    listMaps: vi.fn(),
    createMap: vi.fn(),
    getMap: vi.fn(),
    getMapMeta: vi.fn(),
    saveMap: vi.fn(),
    deleteMap: vi.fn(),
    cloneMap: vi.fn(),
    withStoredBackground: vi.fn(async (input: unknown) => input),
}));

vi.mock('@/lib/server/battle-maps/library-service', () => svc);

const access = vi.hoisted(() => ({ resolveMapReadVersion: vi.fn() }));

vi.mock('@/lib/server/battle-maps/player-access', () => access);

const fog = vi.hoisted(() => ({ isMapFogged: vi.fn() }));

vi.mock('@/lib/server/battle-maps/player-tiles', () => fog);

import { POST as clone } from '../[mapId]/clone/route';
import { DELETE, GET, PUT } from '../[mapId]/route';
import { GET as list, POST } from '../route';

import { ContentError } from '@/lib/server/content/errors';

const ctx = { params: Promise.resolve({ id: 'c1', mapId: 'm1' }) };

const full = {
    id: 'm1',
    name: 'Crypt',
    cols: 20,
    rows: 20,
    version: 2,
    updatedAt: 'x',
    campaignId: 'c1',
    map: {},
    header: { background: null },
    walls: [],
    bars: [],
};

const valid = {
    name: 'Crypt',
    map: { cols: 20, rows: 20, background: null, opacity: 0.5 },
    walls: ['0:0:e'],
};

const validSave = { ...valid, expectedVersion: 1 };

const send = (method: string, body?: unknown, headers?: HeadersInit, q = '') =>
    new Request(`http://x/maps${q}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

const forbidden = () => NextResponse.json({ error: 'x' }, { status: 403 });

beforeEach(() => {
    vi.clearAllMocks();
    auth.requireDM.mockResolvedValue({ userId: 'dm', isDM: true });
    auth.requireCampaignAccess.mockResolvedValue({ userId: 'p', isDM: false });
    access.resolveMapReadVersion.mockImplementation(
        async (_c: string, _m: string, _dm: boolean, requested?: number) => ({
            version: requested,
            battleIds: ['b1'],
        })
    );
    fog.isMapFogged.mockResolvedValue(false);
    svc.getMap.mockResolvedValue(full);
    svc.getMapMeta.mockResolvedValue(full);
});

describe('maps routes', () => {
    it('GET list is DM-only', async () => {
        svc.listMaps.mockResolvedValue([]);

        expect((await list(send('GET'), ctx)).status).toBe(200);

        auth.requireDM.mockResolvedValue(forbidden());

        expect((await list(send('GET'), ctx)).status).toBe(403);
        expect(svc.listMaps).toHaveBeenCalledTimes(1);
    });

    it('GET one by a player without a battle on the map is 403', async () => {
        access.resolveMapReadVersion.mockResolvedValue(forbidden());

        expect((await GET(send('GET'), ctx)).status).toBe(403);
        expect(access.resolveMapReadVersion).toHaveBeenCalledWith(
            'c1',
            'm1',
            false,
            undefined,
            2
        );
        expect(svc.getMap).not.toHaveBeenCalled();
    });

    it('PUT without expectedVersion is 400', async () => {
        expect((await PUT(send('PUT', valid), ctx)).status).toBe(400);
        expect(svc.saveMap).not.toHaveBeenCalled();
    });

    it('POST at the library quota is 409 with the limit param', async () => {
        svc.createMap.mockRejectedValueOnce(
            new ContentError('errors.battleMapLimit', 409, undefined, {
                max: 100,
            })
        );

        expect((await POST(send('POST', valid), ctx)).status).toBe(409);
    });

    it('GET one: 200 with ETag, 304 on match, 404, 403 for another campaign', async () => {
        const ok = await GET(send('GET'), ctx);

        expect(ok.status).toBe(200);
        expect(ok.headers.get('ETag')).toBe('W/"m1-2"');
        expect((await ok.json()).campaignId).toBeUndefined();

        const cached = await GET(
            send('GET', undefined, { 'if-none-match': 'W/"m1-2"' }),
            ctx
        );

        expect(cached.status).toBe(304);
        expect(svc.getMap).toHaveBeenCalledTimes(1);

        svc.getMapMeta.mockResolvedValue(null);
        expect((await GET(send('GET'), ctx)).status).toBe(404);

        svc.getMapMeta.mockResolvedValue({ ...full, campaignId: 'other' });
        expect((await GET(send('GET'), ctx)).status).toBe(403);
    });

    it('GET ?version=N is immutable and skips 304', async () => {
        const res = await GET(
            send(
                'GET',
                undefined,
                { 'if-none-match': 'W/"m1-2"' },
                '?version=1'
            ),
            ctx
        );

        expect(res.status).toBe(200);
        expect(res.headers.get('Cache-Control')).toContain('immutable');
        expect(svc.getMap).toHaveBeenCalledWith('m1', 1);
    });

    it('GET ?version=N gives a player the edges only: hazards and start zones wait behind the fog', async () => {
        const stored = {
            ...full,
            walls: ['0:0:e'],
            bars: ['1:1:s'],
            map: {
                cols: 20,
                rows: 20,
                terrain: { '3:3': { kind: 'hazard', label: 'Lava' } },
                startZones: { enemies: ['4:4'] },
            },
        };

        svc.getMap.mockResolvedValue(stored);

        const read = async () =>
            (
                await GET(send('GET', undefined, undefined, '?version=2'), ctx)
            ).json();

        const seen = await read();

        expect(seen).toMatchObject({ walls: ['0:0:e'], bars: ['1:1:s'] });
        expect(seen).not.toHaveProperty('map');

        auth.requireCampaignAccess.mockResolvedValue({
            userId: 'dm',
            isDM: true,
        });
        expect((await read()).map).toEqual(stored.map);
    });

    it('GET ?version=N under a fog the DM opens by hand: the walls come with the scene, cut, and never from here', async () => {
        fog.isMapFogged.mockResolvedValue(true);

        const read = () =>
            GET(send('GET', undefined, undefined, '?version=2'), ctx);

        const refused = await read();

        expect(refused.status).toBe(403);
        expect(refused.headers.get('Cache-Control') ?? '').not.toContain(
            'immutable'
        );
        expect(fog.isMapFogged).toHaveBeenCalledWith(['b1']);
        expect(svc.getMap).not.toHaveBeenCalled();

        auth.requireCampaignAccess.mockResolvedValue({
            userId: 'dm',
            isDM: true,
        });
        expect((await read()).status).toBe(200);
    });

    it('GET ?version=N of another campaign is 403 before any geometry is loaded', async () => {
        svc.getMapMeta.mockResolvedValue({ ...full, campaignId: 'other' });

        expect(
            (await GET(send('GET', undefined, undefined, '?version=1'), ctx))
                .status
        ).toBe(403);
        expect(svc.getMap).not.toHaveBeenCalled();
    });

    it('clone of another campaign is 403 before any geometry is loaded', async () => {
        svc.getMapMeta.mockResolvedValue({ ...full, campaignId: 'other' });

        expect((await clone(send('POST', {}), ctx)).status).toBe(403);
        expect(svc.getMap).not.toHaveBeenCalled();
    });

    it('PUT/DELETE of a map deleted meanwhile (P2025) is 404', async () => {
        const gone = new Prisma.PrismaClientKnownRequestError('x', {
            code: 'P2025',
            clientVersion: 'test',
        });

        svc.saveMap.mockRejectedValueOnce(gone);
        svc.deleteMap.mockRejectedValueOnce(gone);

        expect((await PUT(send('PUT', validSave), ctx)).status).toBe(404);
        expect((await DELETE(send('DELETE'), ctx)).status).toBe(404);
    });

    it('PUT passes expectedVersion through and maps a conflict to 409', async () => {
        svc.saveMap.mockRejectedValueOnce(
            new ContentError('errors.battleMapConflict', 409)
        );

        const res = await PUT(
            send('PUT', { ...valid, expectedVersion: 2 }),
            ctx
        );

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBe('errors.battleMapConflict');
        expect(svc.saveMap).toHaveBeenCalledWith(
            'm1',
            expect.objectContaining({ expectedVersion: 2 })
        );
    });

    it('GET rejects a bad version', async () => {
        expect(
            (await GET(send('GET', undefined, undefined, '?version=abc'), ctx))
                .status
        ).toBe(400);
    });

    it('writes are DM-only', async () => {
        auth.requireDM.mockResolvedValue(forbidden());

        expect((await POST(send('POST', valid), ctx)).status).toBe(403);
        expect((await PUT(send('PUT', validSave), ctx)).status).toBe(403);
        expect((await DELETE(send('DELETE'), ctx)).status).toBe(403);
        expect((await clone(send('POST', {}), ctx)).status).toBe(403);
        expect(svc.createMap).not.toHaveBeenCalled();
    });

    it('POST creates, PUT saves, invalid body is 400', async () => {
        svc.createMap.mockResolvedValue({ id: 'm1' });
        svc.saveMap.mockResolvedValue({ id: 'm1', version: 3 });

        expect((await POST(send('POST', valid), ctx)).status).toBe(201);
        expect((await PUT(send('PUT', validSave), ctx)).status).toBe(200);

        const dataUrl = {
            ...valid,
            map: { ...valid.map, background: 'data:image/png;base64,AAAA' },
        };

        expect((await POST(send('POST', dataUrl), ctx)).status).toBe(201);

        const badBackground = {
            ...valid,
            map: { ...valid.map, background: 'javascript:alert(1)' },
        };

        expect((await POST(send('POST', badBackground), ctx)).status).toBe(400);

        const tooBig = {
            ...valid,
            map: { ...valid.map, cols: 201, background: 'https://x/y.png' },
        };

        expect((await POST(send('POST', tooBig), ctx)).status).toBe(400);

        const outside = { ...validSave, walls: ['25:0:e'] };

        expect((await PUT(send('PUT', outside), ctx)).status).toBe(400);
    });

    it('PUT shrinking the header below an existing lamp is 400, nothing saved', async () => {
        const lamp = {
            x: 15,
            y: 3,
            radius: 3,
            color: '#ffffff',
            intensity: 1,
            flicker: 0,
        };

        const shrunk = {
            ...validSave,
            map: { ...valid.map, cols: 10, rows: 10, lights: [lamp] },
            walls: [],
        };

        const res = await PUT(send('PUT', shrunk), ctx);

        expect(res.status).toBe(400);
        expect(svc.saveMap).not.toHaveBeenCalled();
    });

    it('DELETE: 409 when a battle uses the map', async () => {
        svc.deleteMap.mockResolvedValue('in-use');

        expect((await DELETE(send('DELETE'), ctx)).status).toBe(409);

        svc.deleteMap.mockResolvedValue('ok');

        expect((await DELETE(send('DELETE'), ctx)).status).toBe(200);
    });

    it('clone 201', async () => {
        svc.cloneMap.mockResolvedValue({ id: 'm2' });

        expect((await clone(send('POST', {}), ctx)).status).toBe(201);
    });
});
