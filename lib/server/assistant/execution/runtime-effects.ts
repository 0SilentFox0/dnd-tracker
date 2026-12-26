import { z } from 'zod';

import type { EffectHandlers } from './effects';

import { pusherServer } from '@/lib/pusher/server';
import { CONTENT_EFFECT_HANDLERS } from '@/lib/server/assistant/actions/content/effects';
import type { JsonValue } from '@/lib/server/assistant/types';
import { runShowMediaCleanup } from '@/lib/server/show/media-effects';
import {
    clearShowBattle,
    clearShowWorld,
    publishShow,
} from '@/lib/server/show/show-store';
import { triggerWorldChanged } from '@/lib/server/world/world-events';
import {
    removeTerrainMaskFiles,
    removeWorldMapFiles,
} from '@/lib/supabase/storage/world-map-storage';
import { fromJson } from '@/lib/utils/common/records/json';
import type { ShowState } from '@/types/media/show';

const battlePublication = z.object({
    battleMessages: z.array(
        z.object({
            channel: z.string(),
            event: z.string(),
            payload: z.unknown(),
        })
    ),
});

const left = z.object({
    campaignId: z.string(),
    battleId: z.string(),
    battleLeftActive: z.literal(true),
});

async function contentEffect(
    kind: 'invalidate' | 'media-cleanup',
    payload: JsonValue,
    key: string
) {
    const handler = CONTENT_EFFECT_HANDLERS[kind];

    if (!handler) throw new Error('Missing content effect handler');

    await handler(payload, key);
}

/** Route by durable payload shape; do not overwrite a domain's handler by spreading. */
export const ASSISTANT_EFFECT_HANDLERS: EffectHandlers = {
    'world-changed': async (payload) => {
        const value = z
            .object({ campaignId: z.string(), mapId: z.string().nullable() })
            .parse(payload);

        await triggerWorldChanged(value.campaignId, value.mapId);
    },
    'world-delete': async (payload) => {
        const value = z
            .object({
                campaignId: z.string(),
                mapIds: z.array(z.string()),
                markerIds: z.array(z.string()),
                files: z.array(z.string()),
                // absent in receipts stored before it was added
                terrainFiles: z.array(z.string()).default([]),
            })
            .parse(payload);

        await clearShowWorld(value.campaignId, {
            mapIds: value.mapIds,
            markerIds: value.markerIds,
        });

        if (value.files.length)
            await removeWorldMapFiles(value.campaignId, value.files);

        if (value.terrainFiles.length)
            await removeTerrainMaskFiles(value.campaignId, value.terrainFiles);
    },
    invalidate: async (payload, key) => {
        const battle = left.safeParse(payload);

        if (battle.success) {
            await clearShowBattle(
                battle.data.campaignId,
                battle.data.battleId,
                { strict: true }
            );

            return;
        }

        await contentEffect('invalidate', payload, key);
    },
    publish: async (payload) => {
        const battle = battlePublication.safeParse(payload);

        if (battle.success) {
            for (const m of battle.data.battleMessages) {
                await pusherServer.trigger(m.channel, m.event, m.payload);
            }

            return;
        }

        const show = z
            .object({
                campaignId: z.string(),
                show: z.object({}).passthrough(),
            })
            .parse(payload);

        await publishShow(show.campaignId, fromJson<ShowState>(show.show), {
            strict: true,
        });
    },
    'media-cleanup': async (payload, key) => {
        if (
            payload &&
            typeof payload === 'object' &&
            !Array.isArray(payload) &&
            'worldMapUrls' in payload
        ) {
            const value = z
                .object({
                    campaignId: z.string(),
                    worldMapUrls: z.array(z.string()),
                })
                .parse(payload);

            await removeWorldMapFiles(value.campaignId, value.worldMapUrls);

            return;
        }

        if (
            payload &&
            typeof payload === 'object' &&
            !Array.isArray(payload) &&
            'urls' in payload
        ) {
            await runShowMediaCleanup(payload);

            return;
        }

        await contentEffect('media-cleanup', payload, key);
    },
};
