import { json, type SeedCtx, type Tx } from './lib';

const HOUR_MS = 3_600_000;

const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

const at = ({ mapId, x, y }: { mapId: string; x: number; y: number }) => ({
    mapId,
    x,
    y,
});

async function seedMaps(tx: Tx, { campaignId, pack: { world } }: SeedCtx) {
    const mapId = world.map.id;

    await tx.worldMap.create({ data: { ...world.map, campaignId } });
    await tx.worldLayer.createMany({
        data: world.layers.map((layer, index) => ({
            ...layer,
            mapId,
            sortOrder: index,
        })),
    });
    await tx.worldMarker.createMany({
        data: world.markers.map(({ polygon, ...marker }, index) => ({
            ...marker,
            ...(polygon && { polygon: json(polygon) }),
            sortOrder: index,
        })),
    });

    for (const place of world.places)
        await tx.worldMap.create({
            data: { ...place, campaignId, fogEnabled: false },
        });

    await tx.worldLocationPage.createMany({
        data: world.locations.map(({ lore, facts, ...page }) => ({
            ...page,
            lore: json(lore),
            facts: json(facts),
        })),
    });
}

/** The walk of the party: log, revealed fog along it and where the heroes stand now */
async function seedJourney(
    tx: Tx,
    { campaignId, userId, pack: { world, heroes } }: SeedCtx
) {
    const heroIds = heroes.map((hero) => hero.id);

    const { hoursAgo: startedHoursAgo, ...session } = world.session;

    const pointOf = (markerId: string) => {
        const marker = world.markers.find((m) => m.id === markerId);

        if (!marker) throw new Error(`Unknown demo marker “${markerId}”.`);

        return at(marker);
    };

    const steps = world.travel.map((step, index) => ({
        ...step,
        from: index > 0 ? pointOf(world.travel[index - 1].to) : null,
        point: pointOf(step.to),
    }));

    await tx.worldSession.deleteMany({ where: { campaignId } });
    await tx.worldSession.create({
        data: { ...session, campaignId, startedAt: hoursAgo(startedHoursAgo) },
    });
    await tx.worldTravelLog.createMany({
        data: steps.map(({ kind, from, to, point, rest, hoursAgo: hours }) => ({
            campaignId,
            mapId: world.map.id,
            sessionId: session.id,
            characterIds: heroIds,
            ...(from && { from: json(from) }),
            to: json(point),
            toMarkerId: kind === 'rest' ? null : to,
            rest: rest ?? 'none',
            kind,
            byUserId: userId,
            createdAt: hoursAgo(hours),
        })),
    });
    await tx.worldReveal.createMany({
        data: heroIds.flatMap((characterId) =>
            steps.flatMap(({ kind, from, point }) =>
                kind === 'travel' && from
                    ? [
                          {
                              mapId: world.map.id,
                              characterId,
                              shape: json({
                                  t: 's',
                                  x1: from.x,
                                  y1: from.y,
                                  x2: point.x,
                                  y2: point.y,
                              }),
                          },
                      ]
                    : []
            )
        ),
    });

    const { x, y } = steps[steps.length - 1].point;

    await tx.worldPosition.createMany({
        data: heroIds.map((characterId, index) => ({
            characterId,
            campaignId,
            mapId: world.map.id,
            x: x + (index % 2 ? 0.012 : -0.012),
            y: y + (index < 2 ? -0.012 : 0.012),
        })),
    });
}

export async function seedWorld(tx: Tx, ctx: SeedCtx) {
    await seedMaps(tx, ctx);
    await seedJourney(tx, ctx);
    await tx.worldNote.createMany({
        data: ctx.pack.world.notes.map((note) => ({
            ...note,
            authorUserId: ctx.userId,
        })),
    });
}
