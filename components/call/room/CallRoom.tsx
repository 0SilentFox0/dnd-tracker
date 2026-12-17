'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import {
    RoomAudioRenderer,
    RoomContext,
    useRoomContext,
} from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';

import { CallDock } from './CallDock';

import { HudButton } from '@/components/hud';
import {
    type CallBridge,
    type CallSession,
    useCallSession,
} from '@/lib/hooks/call';
import { useCallRoom, useCameraFeeds } from '@/lib/hooks/call/room';

function EnableSound() {
    const t = useTranslations('call');

    const room = useRoomContext();

    const [blocked, setBlocked] = useState(!room.canPlaybackAudio);

    useEffect(() => {
        const sync = () => setBlocked(!room.canPlaybackAudio);

        room.on(RoomEvent.AudioPlaybackStatusChanged, sync);

        return () => void room.off(RoomEvent.AudioPlaybackStatusChanged, sync);
    }, [room]);

    if (!blocked) return null;

    return createPortal(
        <HudButton
            className="fixed top-14 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-line)] hud-surface"
            onClick={() => room.startAudio().catch(() => undefined)}
        >
            {t('enableSound')}
        </HudButton>,
        document.body
    );
}

function CameraFeedsPublisher({ bridge }: { bridge: CallBridge }) {
    useCameraFeeds(bridge.setCameras);

    return null;
}

function ConnectedRoom({
    joined,
    bridge,
}: {
    joined: NonNullable<CallSession['room']>;
    bridge: CallBridge;
}) {
    const room = useCallRoom({
        token: joined.token,
        micTrack: joined.micTrack,
        bridge,
    });

    return (
        <RoomContext.Provider value={room}>
            <RoomAudioRenderer />
            <EnableSound />
            <CameraFeedsPublisher bridge={bridge} />
            <CallDock />
        </RoomContext.Provider>
    );
}

export function CallRoom() {
    const { room, bridge } = useCallSession();

    return room ? <ConnectedRoom joined={room} bridge={bridge} /> : null;
}
