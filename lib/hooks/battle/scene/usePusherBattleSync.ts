'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { SOUNDBOARD_PLAY_EVENT } from '@/lib/constants/soundboard';
import { writeAudioSnapshot } from '@/lib/hooks/audio';
import { useBattleResync } from '@/lib/hooks/battle/scene/useBattleResync';
import { battleKeys } from '@/lib/hooks/battles/keys';
import { writeBattleDelta } from '@/lib/hooks/battles/write-battle-delta';
import { usePusherChannel, usePusherConnection } from '@/lib/hooks/common';
import { armUnlock, handleSoundPlayEvent } from '@/lib/hooks/soundboard';
import {
    BATTLE_AUDIO_EVENT,
    battleChannelName,
    battleDmChannelName,
    userChannelName,
} from '@/lib/pusher/channels';
import {
    alwaysSeesEnemyStats,
    controlsNonAlly,
    deltaTouchesOwned,
} from '@/lib/utils/battle/view';
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleAudioEvent } from '@/types/audio';

export type PusherConnectionState =
    | 'connected'
    | 'disconnected'
    | 'connecting'
    | 'unavailable'
    | null;

/** One scene GET per burst of projected deltas (one turn is several actions). */
export const PROJECTED_REFETCH_DEBOUNCE_MS = 400;

const CONNECTION_STATES = new Set([
    'connected',
    'connecting',
    'disconnected',
    'unavailable',
]);

export function usePusherBattleSync(
    campaignId: string,
    battleId: string,
    currentUserId: string | null,
    onTurnStarted: (participantName: string | undefined) => void,
    isDM = false
): { connectionState: PusherConnectionState } {
    const queryClient = useQueryClient();

    const resync = useBattleResync(campaignId, battleId);

    const [rawState, setRawState] = useState<PusherConnectionState>(null);

    const [failedChannels, setFailedChannels] = useState<string[]>([]);

    const resyncedChannelRef = useRef<string | null>(null);

    const channel = battleChannelName(battleId);

    const dmChannel = battleDmChannelName(battleId);

    const [dmSubscribed, setDmSubscribed] = useState<string | null>(null);

    const dmReady = isDM && dmSubscribed === dmChannel;

    usePusherConnection(
        (state) => {
            if (CONNECTION_STATES.has(state))
                setRawState(state as PusherConnectionState);
        },
        () => void resync()
    );

    useEffect(armUnlock, []);

    const refetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);
        },
        []
    );

    const refetchBattleRef = useRef(battleId);

    const invalidateCoalesced = (key: readonly unknown[]) => {
        if (refetchBattleRef.current !== battleId) {
            if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);

            refetchTimerRef.current = null;
            refetchBattleRef.current = battleId;
        }

        if (refetchTimerRef.current) return;

        refetchTimerRef.current = setTimeout(() => {
            refetchTimerRef.current = null;
            void queryClient.invalidateQueries({ queryKey: key });
        }, PROJECTED_REFETCH_DEBOUNCE_MS);
    };

    const applyDelta = (data: unknown) => {
        const key = battleKeys.scene(campaignId, battleId);

        if (!data || typeof data !== 'object' || !('version' in data)) {
            void queryClient.invalidateQueries({ queryKey: key });

            return;
        }

        const signal = data as ClientBattleDelta | BattleRefetchSignal;

        // the DM takes the full delta from the dm channel of the same version, only while that channel is subscribed
        if (dmReady && 'redacted' in signal && signal.redacted) return;

        const cached = queryClient.getQueryData<BattleScene>(key);

        const cachedVersion = cached?.version;

        if (cachedVersion !== undefined && signal.version <= cachedVersion)
            return;

        // the shared channel carries projected enemy stats: a GM without the dm channel, or a viewer who sees exact stats, reads them from the scene
        const projected = 'redacted' in signal && signal.redacted;

        if (
            projected &&
            (isDM ||
                (currentUserId &&
                    cached &&
                    (alwaysSeesEnemyStats(
                        cached.initiativeOrder,
                        currentUserId
                    ) ||
                        controlsNonAlly(
                            cached.initiativeOrder,
                            currentUserId
                        ) ||
                        ('upserted' in signal &&
                            deltaTouchesOwned(
                                signal,
                                cached.initiativeOrder,
                                currentUserId
                            )))))
        ) {
            invalidateCoalesced(key);

            return;
        }

        void writeBattleDelta(queryClient, key, signal);
    };

    const applyAudio = (data: unknown) => {
        const audio = (data as Partial<BattleAudioEvent> | null)?.audio;

        if (!audio || typeof audio.seq !== 'number') return;

        writeAudioSnapshot(
            queryClient,
            battleKeys.audio(campaignId, battleId),
            { audio }
        );
    };

    const onChannelSubscribed = (name: string) => {
        const recovered = failedChannels.includes(name);

        if (!recovered && resyncedChannelRef.current === name) return;

        resyncedChannelRef.current = name;

        if (recovered)
            setFailedChannels((list) => list.filter((n) => n !== name));

        void resync();
    };

    const onChannelError = (name: string, error: unknown) => {
        console.warn(
            '[battle-sync] channel subscription failed, falling back to polling',
            name,
            error
        );
        setFailedChannels((list) =>
            list.includes(name) ? list : [...list, name]
        );
    };

    usePusherChannel(
        isDM ? dmChannel : null,
        // the music of a prepared battle goes to the DM channel only
        { 'battle-delta': applyDelta, [BATTLE_AUDIO_EVENT]: applyAudio },
        {
            onSubscribed: () => {
                setDmSubscribed(dmChannel);
                onChannelSubscribed(dmChannel);
            },
            onError: (error) => {
                setDmSubscribed(null);
                onChannelError(dmChannel, error);
            },
        }
    );

    usePusherChannel(
        channel,
        {
            'battle-delta': applyDelta,
            [SOUNDBOARD_PLAY_EVENT]: (data) =>
                handleSoundPlayEvent(campaignId, data),
            [BATTLE_AUDIO_EVENT]: applyAudio,
        },
        {
            // the cached scene (server HTML or GET) predates the subscription: deltas in between would be lost
            onSubscribed: () => onChannelSubscribed(channel),
            onError: (error) => onChannelError(channel, error),
        }
    );

    usePusherChannel(currentUserId ? userChannelName(currentUserId) : null, {
        'turn-started': (data) => {
            const name = (data as { participantName?: string } | null)
                ?.participantName;

            onTurnStarted(name);
        },
    });

    // connected but the battle channel is not subscribed: no deltas will arrive, let polling work
    const connectionState =
        failedChannels.includes(channel) ||
        (isDM && failedChannels.includes(dmChannel))
            ? 'unavailable'
            : rawState;

    return { connectionState };
}
