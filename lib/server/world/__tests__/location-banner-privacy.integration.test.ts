/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    userId: '',
    afters: [] as Array<() => unknown>,
    trigger: vi.fn(async (..._args: unknown[]) => undefined),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (cb: () => unknown) => m.afters.push(cb),
}));
vi.mock('@/lib/auth', () => ({
    getSessionUserId: async () => m.userId,
    getAuthUser: async () => ({ id: m.userId }),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/app/(app)/campaigns/[id]/campaign-game-shell', () => ({
    CampaignGameShell: () => null,
}));
vi.mock('@/app/(app)/campaigns/[id]/world/page-client', () => ({
    WorldPageClient: () => null,
}));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: m.trigger },
}));
// the real Storage is shared with production
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: { from: () => ({ remove: async () => ({ error: null }) }) },
    }),
}));

import {
    addMarker,
    dropWorldCampaign,
    resetWorld,
    seedWorldCampaign,
    W,
    wid,
} from './fixtures/world-campaign';

import '@/lib/server/systems/registry';
import WorldPage from '@/app/(app)/campaigns/[id]/world/page';
import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import {
    getLocationPageHandler,
    putLocationPageHandler,
} from '@/lib/server/world/location/page-handlers';
import { getWorldMapHandler } from '@/lib/server/world/map/handlers';
import { updateWorldMarkerHandler } from '@/lib/server/world/map/marker-handlers';
import { viewHandler } from '@/lib/server/world/map/view-handlers';
import { travelHandler } from '@/lib/server/world/travel/handlers';

const C = W.campaign;

const LIT = { x: 0.2, y: 0.2 };

const DARK = { x: 0.9, y: 0.9 };

const DARK_ZONE = {
    kind: 'zone',
    polygon: [
        [0.8, 0.8],
        [0.95, 0.9],
        [0.9, 0.95],
    ],
};

/** Both heroes see around (0.2, 0.2) of the root; nobody has been to the cave behind the gate. */
const PLACES = {
    lit: LIT,
    dark: DARK,
    always: { ...DARK, alwaysVisible: true },
    'on-dm': { ...LIT, layerId: wid('l-dm') },
    'on-dm-always': { ...LIT, layerId: wid('l-dm'), alwaysVisible: true },
    'on-ann': { ...LIT, layerId: wid('l-ann') },
    placeholder: { ...LIT, name: 'New point' },
    'zone-dark': { ...DARK, ...DARK_ZONE },
    'in-cave': { mapId: W.cave, alwaysVisible: true },
};

type Place = keyof typeof PLACES;

const NAMES = Object.keys(PLACES) as Place[];

const banner = (name: string) => `https://cdn.test/banner-${name}.webp`;

const req = (data: unknown) =>
    new Request('http://x', { method: 'POST', body: JSON.stringify(data) });

const as = <T>(userId: string, run: () => Promise<T>) => {
    m.userId = userId;

    return run();
};

async function seed() {
    await resetWorld();
    await prisma.campaignShow.deleteMany({ where: { campaignId: C } });

    for (const [name, visibility, heroIds] of [
        ['l-dm', 'dm', []],
        ['l-ann', 'heroes', [W.annHero]],
    ] as const)
        await prisma.worldLayer.create({
            data: {
                id: wid(name),
                mapId: W.root,
                name,
                visibility,
                heroes: { create: heroIds.map((characterId) => ({ characterId })) },
            },
        });

    for (const name of NAMES) {
        await addMarker(wid(name), PLACES[name]);
        await prisma.worldLocationPage.create({
            data: { markerId: wid(name), bannerUrl: banner(name) },
        });
    }

    await prisma.worldReveal.createMany({
        data: [W.annHero, W.bobHero].map((characterId) => ({
            mapId: W.root,
            characterId,
            shape: { t: 'p', ...LIT },
        })),
    });
}

/** Every banner named anywhere in a text, whatever field it hides in. */
const bannersIn = (text: string) =>
    NAMES.filter((name) => text.includes(`"${banner(name)}"`));

const viewText = async (userId: string, mapId: string) => {
    const res = await as(userId, () =>
        viewHandler(new Request(`http://x/view?mapId=${mapId}`), C)
    );

    return res.status === 200 ? res.text() : '';
};

const listed = async (userId: string) =>
    bannersIn(
        (await viewText(userId, W.root)) + (await viewText(userId, W.cave))
    );

/** Everything the server page passes down, which is what its HTML carries. */
const pageText = async (userId: string, map?: string) =>
    JSON.stringify(
        await as(userId, () =>
            WorldPage({
                params: Promise.resolve({ id: C }),
                searchParams: Promise.resolve({ map }),
            })
        ),
        (key, value: unknown) => (key.startsWith('_') ? undefined : value)
    );

const openable = async (userId: string) => {
    const open: Place[] = [];

    for (const name of NAMES) {
        const res = await as(userId, () =>
            getLocationPageHandler(C, wid(name))
        );

        if (res.status === 200) open.push(name);
    }

    return open;
};

/** Runs a change and answers what each player's private channel and the shared channel carried. */
async function heard(run: () => Promise<Response>) {
    m.afters.length = 0;
    expect((await run()).status).toBeLessThan(300);
    m.trigger.mockClear();

    while (m.afters.length)
        await Promise.all(m.afters.splice(0).map((cb) => cb()));

    const on = (channel: string) =>
        JSON.stringify(
            m.trigger.mock.calls.filter(([name]) => name === channel)
        );

    return {
        ann: on(`private-notify-${W.ann}`),
        bob: on(`private-notify-${W.bob}`),
        shared: on(`private-show-${C}`),
    };
}

const removeBanner = (name: Place) => () =>
    as(W.dm, () =>
        putLocationPageHandler(
            req({ expectedVersion: 1, bannerUrl: null }),
            C,
            wid(name)
        )
    );

const editMarker = (name: Place, patch: object) => () =>
    as(W.dm, () => updateWorldMarkerHandler(req(patch), C, wid(name)));

describe.skipIf(!isLocalDevDatabaseEnv())('banner of a location', () => {
    beforeAll(seedWorldCampaign);

    afterAll(dropWorldCampaign);

    beforeEach(seed);

    it('a player is given it only for a place whose page opens for them now', async () => {
        const ann = await openable(W.ann);

        expect(ann).toEqual(['lit', 'always', 'on-ann']);
        expect(await listed(W.ann)).toEqual(ann);

        const bob = await openable(W.bob);

        expect(bob).toEqual(['lit', 'always']);
        expect(await listed(W.bob)).toEqual(bob);
    });

    it('the first HTML of the page names no other banner, whatever map is asked for', async () => {
        expect(bannersIn(await pageText(W.ann))).toEqual(['lit', 'always', 'on-ann']);
        expect(bannersIn(await pageText(W.bob))).toEqual(['lit', 'always']);
        expect(bannersIn(await pageText(W.bob, W.cave))).toEqual(['lit', 'always']);
    });

    it('a map shown to the players opens its places, and closes them again', async () => {
        await prisma.campaignShow.create({
            data: { campaignId: C, world: { mapId: W.cave } },
        });

        expect(await openable(W.bob)).toContain('in-cave');
        expect(await listed(W.bob)).toContain('in-cave');

        await prisma.campaignShow.deleteMany({ where: { campaignId: C } });

        expect(await openable(W.bob)).not.toContain('in-cave');
        expect(await listed(W.bob)).not.toContain('in-cave');
    });

    it('the DM is given all of them on the map of the editor', async () => {
        const text = await as(W.dm, async () =>
            (await getWorldMapHandler(C, W.root)).text()
        );

        expect(bannersIn(text)).toEqual(NAMES.filter((n) => n !== 'in-cave'));
    });

    it.each<Place>(['dark', 'on-dm', 'on-dm-always', 'zone-dark', 'placeholder', 'in-cave'])(
        'a new banner of a hidden place is not heard: %s',
        async (name) => {
            expect(await heard(removeBanner(name))).toEqual({
                ann: '[]',
                bob: '[]',
                shared: '[]',
            });
        }
    );

    it('a new banner reaches those who see the place', async () => {
        const forAnn = await heard(removeBanner('on-ann'));

        expect(forAnn.ann).toContain(wid('on-ann'));
        expect(forAnn.bob).toBe('[]');
        expect(await listed(W.ann)).toEqual(['lit', 'always']);

        const both = await heard(removeBanner('lit'));

        expect(both.ann).toContain(wid('lit'));
        expect(both.bob).toContain(wid('lit'));
    });

    it('an unseen edit of a place with a banner stays unheard, a seen one keeps the banner', async () => {
        expect(await heard(editMarker('lit', { dmNote: 'secret' }))).toEqual({
            ann: '[]',
            bob: '[]',
            shared: '[]',
        });

        const moved = await heard(editMarker('lit', { x: 0.21 }));

        expect(bannersIn(moved.bob)).toEqual(['lit']);
        expect(bannersIn(moved.shared)).toEqual([]);
    });

    it('a place that comes into sight brings its banner, one that leaves takes it away', async () => {
        const shown = await heard(editMarker('dark', { alwaysVisible: true }));

        expect(bannersIn(shown.bob)).toEqual(['dark']);

        const hidden = await heard(editMarker('dark', { alwaysVisible: false }));

        expect(bannersIn(hidden.bob)).toEqual([]);
        expect(await listed(W.bob)).toEqual(['lit', 'always']);
    });

    it('a walk opens the banner to the walker alone', async () => {
        const walk = await heard(() =>
            as(W.dm, () =>
                travelHandler(
                    req({
                        mapId: W.root,
                        characterIds: [W.annHero],
                        to: DARK,
                        rest: 'none',
                    }),
                    C
                )
            )
        );

        expect(bannersIn(walk.ann)).toEqual(['dark', 'zone-dark']);
        expect(bannersIn(walk.bob)).toEqual([]);
    });
});
