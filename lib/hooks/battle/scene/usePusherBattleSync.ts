'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { SOUNDBOARD_PLAY_EVENT } from '@/lib/constants/soundboard';
import { writeAudioSnapshot } from '@/lib/hooks/audio';
import { useBattleResync } from '@/lib/hooks/battle/scene/useBattleResync';
import { battleKeys } from '@/lib/hooks/battles/keys';
import { useSceneRefetch } from '@/lib/hooks/battles/useSceneRefetch';
import { mergeBattleDelta } from '@/lib/hooks/battles/write-battle-delta';
import { usePusherChannel, usePusherConnection } from '@/lib/hooks/common';
import { armUnlock, handleSoundPlayEvent } from '@/lib/hooks/soundboard';
import {
    BATTLE_AUDIO_EVENT,
    battleChannelName,
    battleDmChannelName,
    userChannelName,
} from '@/lib/pusher/channels';
import { missingInPublicDelta } from '@/lib/utils/battle/view';
import { readFrame } from '@/lib/utils/battle/view/nameless';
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

const CONNECTION_STATES = new Set([
    'connected',
    'connecting',
    'disconnected',
    'unavailable',
]);

type Signal = ClientBattleDelta | BattleRefetchSignal;

const inOwnWords = (
    signal: Signal,
    cached: BattleScene | undefined,
    userId: string | null
): Signal =>
    'refetch' in signal || !cached || !userId
        ? signal
        : readFrame(signal, cached, userId);

const missingFor = (
    userId: string,
    signal: Signal,
    cached: BattleScene,
    next: BattleScene | 'refetch'
) =>
    missingInPublicDelta(cached, next === 'refetch' ? cached : next, userId) ??
    ('personal' in signal && signal.personal?.includes(userId) ? 'own' : null);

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

    const refetch = useSceneRefetch(campaignId, battleId);

    const applyDelta = (data: unknown) => {
        const key = battleKeys.scene(campaignId, battleId);

        if (!data || typeof data !== 'object' || !('version' in data)) {
            void queryClient.invalidateQueries({ queryKey: key });

            return;
        }

        const signal = data as Signal;

        const projected = signal.redacted === true;

        // the DM takes the full delta from the dm channel of the same version, only while that channel is subscribed
        if (dmReady && projected) return;

        const cached = queryClient.getQueryData<BattleScene>(key);

        if (cached?.version !== undefined && signal.version <= cached.version)
            return;

        const next = mergeBattleDelta(
            cached,
            inOwnWords(signal, cached, currentUserId)
        );

        const missing =
            projected && !isDM && currentUserId && cached
                ? missingFor(currentUserId, signal, cached, next)
                : null;

        // stats this very delta opens or closes come only from a GET, whatever version the own answer brings
        if (missing === 'everyone') refetch.defer(Infinity);
        else if (missing === 'own' || (projected && isDM))
            refetch.defer(signal.version);
        else if (next === 'refetch') refetch.lost(signal.version);
        else queryClient.setQueryData(key, next);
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
