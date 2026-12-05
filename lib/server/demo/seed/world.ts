import { json, MAPS, type SeedCtx, type Tx } from './lib';

export async function seedWorld(tx: Tx, { campaignId, userId, ids }: SeedCtx) {
        const world = await tx.worldMap.create({
            data: {
                id: ids.maps.world,
                campaignId: campaignId,
                name: 'Briarwood and Alderwake',
                imageUrl: MAPS.world,
                width: 1398,
                height: 1080,
                fogEnabled: false,
                revealRadius: 1,
            },
        });

        await tx.worldLayer.create({
            data: {
                id: ids.layers.paths,
                mapId: world.id,
                name: 'Hidden paths',
                color: '#82a69a',
                visibility: 'all',
                sortOrder: 0,
            },
        });

        const points = await Promise.all([
            tx.worldMarker.create({
                data: {
                    id: ids.markers.village,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.22,
                    y: 0.62,
                    name: 'Alderwake',
                    icon: 'home',
                    alwaysVisible: true,
                    sortOrder: 0,
                    dmNote: 'Ivo and Tamsin offer the first clues.',
                },
            }),
            tx.worldMarker.create({
                data: {
                    id: ids.markers.grove,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.56,
                    y: 0.43,
                    name: 'Listening Grove',
                    icon: 'tree',
                    alwaysVisible: true,
                    sortOrder: 1,
                    dmNote: 'Three listening bowls guard the gate.',
                },
            }),
            tx.worldMarker.create({
                data: {
                    id: ids.markers.vault,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.82,
                    y: 0.24,
                    name: 'Root Vault',
                    icon: 'mountain',
                    alwaysVisible: true,
                    sortOrder: 2,
                    dmNote: 'A shifting maze leads to the Warden.',
                },
            }),
        ]);

        await tx.worldMarker.createMany({
            data: [
                {
                    id: ids.markers.zoneNorth,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.42,
                    y: 0.2,
                    polygon: json([
                        [0.08, 0.12],
                        [0.58, 0.08],
                        [0.54, 0.34],
                        [0.12, 0.4],
                    ]),
                    name: 'Northwood',
                    color: '#52715a',
                    sortOrder: 3,
                    alwaysVisible: true,
                },
                {
                    id: ids.markers.zoneSouth,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.48,
                    y: 0.73,
                    polygon: json([
                        [0.1, 0.57],
                        [0.48, 0.52],
                        [0.64, 0.88],
                        [0.16, 0.91],
                    ]),
                    name: 'Silver Creek',
                    color: '#82a69a',
                    sortOrder: 4,
                    alwaysVisible: true,
                },
                {
                    id: ids.markers.zoneRidge,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.79,
                    y: 0.25,
                    polygon: json([
                        [0.62, 0.1],
                        [0.95, 0.08],
                        [0.93, 0.42],
                        [0.66, 0.4],
                    ]),
                    name: 'Thornridge',
                    color: '#a8745a',
                    sortOrder: 5,
                    alwaysVisible: true,
                },
                {
                    id: ids.markers.zoneMarsh,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.78,
                    y: 0.71,
                    polygon: json([
                        [0.6, 0.55],
                        [0.92, 0.52],
                        [0.9, 0.9],
                        [0.66, 0.88],
                    ]),
                    name: 'Hollow Marsh',
                    color: '#7a8f5a',
                    sortOrder: 6,
                    alwaysVisible: true,
                },
                {
                    id: ids.markers.crossing,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.34,
                    y: 0.56,
                    name: 'Old Stone Crossing',
                    icon: 'landmark',
                    layerId: ids.layers.paths,
                    alwaysVisible: true,
                    sortOrder: 7,
                    description: 'Moss-covered stones where Silver Creek bends.',
                },
                {
                    id: ids.markers.tower,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.45,
                    y: 0.5,
                    name: 'Ruined Bell Tower',
                    icon: 'castle',
                    layerId: ids.layers.paths,
                    alwaysVisible: true,
                    sortOrder: 8,
                    description: 'A cracked bell still hangs in the tower.',
                },
            ],
        });
        for (const [index, marker] of points.entries()) {
            const [name, imageUrl] = [
                ['Alderwake', MAPS.alderwake],
                ['Listening Grove', MAPS.grove],
                ['Root Vault', MAPS.vault],
            ][index] as [string, string];

            const dimensions = [
                [736, 823],
                [3000, 3256],
                [613, 792],
            ][index] as [number, number];

            await tx.worldMap.create({
                data: {
                    id: [
                        ids.maps.alderwake,
                        ids.maps.grove,
                        ids.maps.vault,
                    ][index],
                    campaignId: campaignId,
                    parentMarkerId: marker.id,
                    name,
                    imageUrl,
                    width: dimensions[0],
                    height: dimensions[1],
                    fogEnabled: false,
                },
            });
        }

        const heroIds = Object.values(ids.characters);

        const at = (marker: { x: number; y: number }) => ({
            mapId: world.id,
            ...marker,
        });

        const village = at({ x: 0.22, y: 0.62 });

        const crossing = at({ x: 0.34, y: 0.56 });

        const tower = at({ x: 0.45, y: 0.5 });

        const grove = at({ x: 0.56, y: 0.43 });

        const hoursAgo = (hours: number) =>
            new Date(Date.now() - hours * 3_600_000);

        await tx.worldSession.deleteMany({
            where: { campaignId: campaignId },
        });
        await tx.worldSession.create({
            data: {
                id: ids.session,
                campaignId: campaignId,
                name: 'Session 1 · The road to the grove',
                description: 'From Alderwake across the creek to the Listening Grove.',
                color: '#d3b060',
                startedAt: hoursAgo(8),
            },
        });

        const step = (
            hours: number,
            kind: 'enter' | 'travel' | 'rest',
            from: ReturnType<typeof at> | null,
            to: ReturnType<typeof at>,
            toMarkerId: string | null,
            rest = 'none'
        ) => ({
            campaignId: campaignId,
            mapId: world.id,
            sessionId: ids.session,
            characterIds: heroIds,
            ...(from && { from: json(from) }),
            to: json(to),
            toMarkerId,
            rest,
            kind,
            byUserId: userId,
            createdAt: hoursAgo(hours),
        });

        await tx.worldTravelLog.createMany({
            data: [
                step(6, 'enter', null, village, ids.markers.village),
                step(5, 'travel', village, crossing, ids.markers.crossing),
                step(4, 'travel', crossing, tower, ids.markers.tower, 'short'),
                step(3, 'travel', tower, grove, ids.markers.grove),
                step(1, 'rest', grove, grove, null, 'long'),
            ],
        });
        await tx.worldPosition.createMany({
            data: heroIds.map((characterId, index) => ({
                characterId,
                campaignId: campaignId,
                mapId: world.id,
                x: grove.x + (index % 2 ? 0.012 : -0.012),
                y: grove.y + (index < 2 ? -0.012 : 0.012),
            })),
        });
        await tx.worldNote.createMany({
            data: [
                {
                    markerId: ids.markers.village,
                    authorUserId: userId,
                    characterId: ids.characters.scout,
                    visibility: 'public',
                    text: 'Ivo Pell the bellmaker can lend a tuning pin. Ask about the missing fourth note.',
                },
                {
                    markerId: ids.markers.grove,
                    authorUserId: userId,
                    characterId: ids.characters.rogue,
                    visibility: 'public',
                    text: 'Three bowls by the gate: droplet, leaf, mountain. Silver moss grows toward the broken fork.',
                },
            ],
        });
}
