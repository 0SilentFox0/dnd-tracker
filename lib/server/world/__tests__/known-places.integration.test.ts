/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    addMarker,
    dropWorldCampaign,
    resetWorld,
    seedWorldCampaign,
    W,
    wid,
} from './fixtures/world-campaign';

import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { visibleMarkersOf } from '@/lib/server/world/map/visible-markers';
import {
    knownDestination,
    travelDestinationsFor,
} from '@/lib/server/world/travel/destinations';
import { readTravelLog } from '@/lib/server/world/travel/log';

const layer = (name: string, visibility: string, heroIds: string[] = []) =>
    prisma.worldLayer.create({
        data: {
            id: wid(name),
            mapId: W.root,
            name,
            visibility,
            heroes: { create: heroIds.map((characterId) => ({ characterId })) },
        },
    });

const short = (id: string) => id.replace(wid(''), '');

const reveal = (mapId: string, characterId: string, x: number, y: number) => ({
    mapId,
    characterId,
    shape: { t: 'p', x, y },
});

const LIT = { x: 0.2, y: 0.2 };

const DARK = { x: 0.9, y: 0.9 };

/**
 * Root (fog): both heroes see around (0.2, 0.2), Ann alone around (0.2, 0.6).
 * City (no fog): Ann stands there. Vault: nobody has been there.
 */
async function seedHiddenCases() {
    await resetWorld();
    await layer('l-dm', 'dm');
    await layer('l-all', 'all');
    await layer('l-ann', 'heroes', [W.annHero]);
    await layer('l-bob', 'heroes', [W.bobHero]);

    await addMarker(wid('lit'), LIT);
    await addMarker(wid('dark'), DARK);
    await addMarker(wid('always'), { ...DARK, alwaysVisible: true });
    await addMarker(wid('ann-only'), { x: 0.2, y: 0.6 });
    await addMarker(wid('on-dm'), { ...LIT, layerId: wid('l-dm') });
    await addMarker(wid('on-dm-always'), {
        ...LIT,
        layerId: wid('l-dm'),
        alwaysVisible: true,
    });
    await addMarker(wid('on-all'), { ...LIT, layerId: wid('l-all') });
    await addMarker(wid('on-all-dark'), { ...DARK, layerId: wid('l-all') });
    await addMarker(wid('on-ann'), { ...LIT, layerId: wid('l-ann') });
    await addMarker(wid('on-bob'), { ...LIT, layerId: wid('l-bob') });
    await addMarker(wid('blank'), { ...LIT, name: ' ' });
    await addMarker(wid('placeholder'), { ...LIT, name: 'New point' });
    await addMarker(wid('zone-lit'), {
        ...DARK,
        kind: 'zone',
        polygon: [
            [0.2, 0.2],
            [0.95, 0.9],
            [0.9, 0.95],
        ],
    });
    await addMarker(wid('zone-dark'), {
        ...DARK,
        kind: 'zone',
        polygon: [
            [0.8, 0.8],
            [0.95, 0.9],
            [0.9, 0.95],
        ],
    });

    for (const [name, parent, fogEnabled] of [
        ['city', 'always', false],
        ['vault', 'dark', false],
    ] as const) {
        await prisma.worldMap.create({
            data: {
                id: wid(name),
                campaignId: W.campaign,
                name,
                imageUrl: `/${name}.webp`,
                width: 1000,
                height: 1000,
                parentMarkerId: wid(parent),
                fogEnabled,
            },
        });
        await addMarker(wid(`in-${name}`), { mapId: wid(name) });
    }

    await prisma.worldReveal.createMany({
        data: [
            reveal(W.root, W.annHero, LIT.x, LIT.y),
            reveal(W.root, W.bobHero, LIT.x, LIT.y),
            reveal(W.root, W.annHero, 0.2, 0.6),
        ],
    });
    await prisma.worldPosition.update({
        where: { characterId: W.annHero },
        data: { mapId: wid('city'), x: 0.5, y: 0.5 },
    });
}

const ann = { userId: W.ann, isDM: false };

const bob = { userId: W.bob, isDM: false };

const dm = { userId: W.dm, isDM: true };

const placesOf = async (heroId: string, viewer: typeof ann) =>
    Object.fromEntries(
        (await travelDestinationsFor(W.campaign, heroId, viewer)).maps.map(
            (m) => [short(m.id), m.markers.map((k) => short(k.id)).sort()]
        )
    );

const ANN_ROOT = ['always', 'ann-only', 'lit', 'on-all', 'on-ann'];

const BOB_ROOT = ['always', 'lit', 'on-all', 'on-bob'];

const DM_ROOT = [
    ...ANN_ROOT,
    'dark',
    'gate',
    'on-all-dark',
    'on-bob',
    'on-dm',
    'on-dm-always',
].sort();

describe.skipIf(!isLocalDevDatabaseEnv())('places a viewer knows', () => {
    beforeAll(async () => {
        await seedWorldCampaign();
        await seedHiddenCases();
    });

    afterAll(dropWorldCampaign);

    it('destinations keep fog, layers and unknown maps hidden', async () => {
        expect(await placesOf(W.annHero, ann)).toEqual({
            root: ANN_ROOT,
            city: ['in-city'],
        });
        expect(await placesOf(W.bobHero, bob)).toEqual({ root: BOB_ROOT });
        expect(await placesOf(W.annHero, dm)).toEqual({
            root: DM_ROOT,
            city: ['in-city'],
            vault: ['in-vault'],
        });
    });

    it('knownDestination accepts exactly the listed places', async () => {
        const all = await prisma.worldMarker.findMany({
            where: { map: { campaignId: W.campaign } },
            select: { id: true },
        });

        for (const [heroId, viewer] of [
            [W.annHero, ann],
            [W.bobHero, bob],
            [W.annHero, dm],
        ] as const) {
            const listed = Object.values(await placesOf(heroId, viewer))
                .flat()
                .sort();

            const accepted: string[] = [];

            for (const { id } of all)
                if (await knownDestination(W.campaign, heroId, viewer, id))
                    accepted.push(short(id));

            expect(accepted.sort()).toEqual(listed);
        }
    });

    it('knownDestination answers the map size and the marker point', async () => {
        expect(
            await knownDestination(W.campaign, W.annHero, ann, wid('lit'))
        ).toEqual({
            dest: { id: W.root, revealRadius: 0.1, width: 1000, height: 1000 },
            marker: { id: wid('lit'), name: wid('lit'), ...LIT },
            layerId: null,
        });
        expect(
            await knownDestination('another', W.annHero, dm, wid('lit'))
        ).toBeNull();
    });

    it('quest markers follow the same rules, zones included', async () => {
        const maps = [W.root, wid('city'), wid('vault'), W.root];

        const seen = async (userId: string) =>
            [...(await visibleMarkersOf(W.campaign, userId, maps))]
                .map(short)
                .sort();

        expect(await seen(W.ann)).toEqual(
            [...ANN_ROOT, 'blank', 'in-city', 'placeholder', 'zone-lit'].sort()
        );
        expect(await seen(W.bob)).toEqual(
            [...BOB_ROOT, 'blank', 'placeholder', 'zone-lit'].sort()
        );
    });

    it('the travel journal names a place only to those who see its marker', async () => {
        const stops = ['lit', 'on-dm', 'on-dm-always', 'on-ann', 'on-bob', 'dark'];

        await prisma.worldTravelLog.createMany({
            data: stops.map((name, i) => ({
                campaignId: W.campaign,
                mapId: W.root,
                characterIds: [W.annHero, W.bobHero],
                to: { mapId: W.root, ...LIT },
                toMarkerId: wid(name),
                rest: 'none',
                kind: 'travel',
                byUserId: W.dm,
                createdAt: new Date(Date.UTC(2026, 0, 1, 0, stops.length - i)),
            })),
        });

        const named = async (viewer?: { userId: string; heroIds: string[] }) =>
            (await readTravelLog(W.campaign, 20, viewer)).map(
                (e) => e.toMarkerName && short(e.toMarkerName)
            );

        expect(await named()).toEqual(stops);
        expect(
            await named({ userId: W.ann, heroIds: [W.annHero] })
        ).toEqual(['lit', null, null, 'on-ann', null, null]);
        expect(
            await named({ userId: W.bob, heroIds: [W.bobHero] })
        ).toEqual(['lit', null, null, null, 'on-bob', null]);
    });
});
