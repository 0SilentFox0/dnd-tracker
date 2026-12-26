import { after } from 'next/server';

import 'server-only';
import { prisma } from '@/lib/db';
import {
    notifyChannelName,
    showChannelName,
    WORLD_CHANGED_EVENT,
} from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import { outsideWriteScope } from '@/lib/server/content/write-context';
import {
    isDM,
    knowsMap,
    type Player,
    readMembers,
    readScenes,
    snapshotViews,
    viewOf,
} from '@/lib/server/world/map/scene';
import { diffViews } from '@/lib/server/world/map/view-diff';
import type { WorldChange, WorldScene } from '@/lib/server/world/world-change';
import type { WorldChangedEvent, WorldViewEvent } from '@/types/campaign/world';

type Update = Pick<WorldViewEvent, 'view' | 'journal'>;

type SceneChange = Extract<WorldChange, { kind: 'scene' }>;

const EVERY_MAP = { mapId: null };

// Pusher rejects event data over 10 KB
const MAX_EVENT_BYTES = 9_000;

let lastSeq = 0;

/** Monotonic per instance; a client reads again whatever comes out of order. */
const nextSeq = () => (lastSeq = Math.max(Date.now(), lastSeq + 1));

/** A DM sees everything, so for them the map id is enough. */
function dmUpdate(mapId: string | null, change?: WorldChange): Update {
    const journal =
        !change ||
        change.kind === 'session' ||
        ('travelled' in change && !!change.travelled);

    const logOnly = change?.kind === 'log' || change?.kind === 'session';

    return {
        ...(!logOnly && {
            view: change?.kind === 'scene' ? { mapId } : EVERY_MAP,
        }),
        ...(journal && { journal }),
    };
}

function sceneUpdate(
    scene: WorldScene,
    before: WorldScene,
    player: Player
): Update['view'] {
    const [was, is] = [viewOf(before, player), viewOf(scene, player)];

    if (!was && !is) return undefined;

    if (!was || !is) return EVERY_MAP;

    const diff = diffViews(was, is);

    if (!diff) return undefined;

    const { id: mapId } = scene.map;

    return diff === 'reload' ? { mapId } : { mapId, patch: diff };
}

async function sceneUpdates(
    campaignId: string,
    mapId: string,
    change: SceneChange
): Promise<(userId: string) => Update> {
    const {
        scenes: [scene],
        playerOf,
    } = await readScenes(campaignId, [mapId]);

    if (!scene) return () => ({});

    const before = change.undo(scene);

    return (userId) => {
        const player = playerOf(userId);

        return {
            view: sceneUpdate(scene, before, player),
            ...(change.travelled?.some((id) => player.heroIds.includes(id)) && {
                journal: true,
            }),
        };
    };
}

async function ownersOf(heroIds: string[]) {
    const heroes = await prisma.character.findMany({
        where: { id: { in: heroIds } },
        select: { controlledBy: true },
    });

    return new Set(heroes.map((h) => h.controlledBy));
}

async function playerUpdates(
    campaignId: string,
    mapId: string | null,
    change?: WorldChange
): Promise<(userId: string) => Update> {
    // the caller could not say what changed
    if (!change) return () => ({ view: EVERY_MAP, journal: true });

    switch (change.kind) {
        case 'scene':
            return mapId
                ? sceneUpdates(campaignId, mapId, change)
                : () => ({});

        case 'tree': {
            const { mapIds, views } = change.before;

            const now = await snapshotViews(campaignId, mapIds);

            return (userId) =>
                views.get(userId) === now.views.get(userId)
                    ? {}
                    : { view: EVERY_MAP };
        }

        case 'picture': {
            const { scenes, playerOf } = await readScenes(
                campaignId,
                mapId ? [mapId] : []
            );

            return (userId) =>
                scenes.some((s) => knowsMap(s, playerOf(userId).heroIds))
                    ? { view: EVERY_MAP }
                    : {};
        }

        case 'crossing':
        case 'log': {
            const owners = await ownersOf(change.travelled);

            return (userId) => ({
                ...(change.kind === 'crossing' && { view: EVERY_MAP }),
                ...(owners.has(userId) && { journal: true }),
            });
        }

        case 'session':
            return () => ({ journal: true });
    }
}

const send = (channel: string, event: WorldViewEvent | WorldChangedEvent) =>
    safePusherTrigger(pusherServer, channel, WORLD_CHANGED_EVENT, event, {
        action: 'world changed',
    });

function fitted(event: WorldViewEvent): WorldViewEvent {
    const { view } = event;

    return view?.patch &&
        Buffer.byteLength(JSON.stringify(event)) > MAX_EVENT_BYTES
        ? { ...event, view: { mapId: view.mapId } }
        : event;
}

/**
 * Each member gets, on their own private channel, only what changed in their own view: a player whose
 * view stays the same gets nothing, so an event never hints at a hidden marker, layer or enemy.
 */
export async function triggerWorldChanged(
    campaignId: string,
    mapId: string | null,
    change?: WorldChange
): Promise<void> {
    const seq = nextSeq();

    const [members, playerUpdate] = await Promise.all([
        readMembers(campaignId),
        playerUpdates(campaignId, mapId, change),
    ]);

    const updates = members.flatMap((member) => {
        const { userId } = member;

        const update = isDM(member)
            ? dmUpdate(mapId, change)
            : playerUpdate(userId);

        return update.view || update.journal
            ? [{ userId, update, player: !isDM(member) }]
            : [];
    });

    await Promise.all([
        ...updates.map(({ userId, update }) =>
            send(
                notifyChannelName(userId),
                fitted({ campaignId, seq, ...update })
            )
        ),
        // tabs opened before the release listen to the shared channel only: drop this after it
        ...(updates.some((u) => u.player)
            ? [
                  send(showChannelName(campaignId), {
                      campaignId,
                      mapId: null,
                      seq,
                      targeted: true,
                  }),
              ]
            : []),
    ]);
}

/** Runs after the response, so after the commit: `undo` starts from the stored scene. */
export function publishWorldChanged(
    campaignId: string,
    mapId: string | null,
    change?: WorldChange
): void {
    after(() =>
        outsideWriteScope(() => triggerWorldChanged(campaignId, mapId, change))
    );
}
