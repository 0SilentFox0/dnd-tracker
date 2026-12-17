'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { ToastHost } from '@/components/common/shell/ToastHost';
import {
    CallCamerasContext,
    CallControlsContext,
    CallPresenceContext,
    CallSessionContext,
    closeCallSheet,
    useCallAutoLeave,
    useCallController,
    useCallMuteHotkey,
} from '@/lib/hooks/call';
import { useToasts } from '@/lib/hooks/common';
import { useActiveSession } from '@/lib/hooks/sessions';

const NOTICE_TEXT = {
    'call.micBlocked': 'micBlocked',
    'call.joinFailed': 'joinFailed',
    'call.dropped': 'dropped',
    'call.duplicate': 'duplicate',
} as const;

export function CallProvider({
    campaignId,
    isDM,
    children,
}: {
    campaignId: string;
    isDM: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('call');

    const { toasts, push, dismiss } = useToasts();

    const { controls, presence, room, bridge, cameras } = useCallController(
        campaignId,
        {
            onNotice: (key) =>
                push({
                    id: key,
                    text: t(NOTICE_TEXT[key]),
                }),
        }
    );

    const { data } = useActiveSession(campaignId);

    const connected =
        controls.status === 'connected' || controls.status === 'reconnecting';

    useCallAutoLeave(
        {
            connected,
            participants: presence.participants,
            lastSpeechAt: presence.lastSpeechAt,
        },
        (reason) => {
            controls.leave();
            push({
                id: `left-${reason}`,
                text: t(reason === 'alone' ? 'leftAlone' : 'leftSilence'),
            });
        }
    );

    useCallMuteHotkey(controls.status === 'connected', controls.toggleMic);

    useEffect(() => {
        if (controls.status === 'idle') closeCallSheet();
    }, [controls.status]);

    const prefetch = !!data?.session && !!controls.availability?.voice;

    useEffect(() => {
        if (prefetch) void import('./room/CallRoom');
    }, [prefetch]);

    const session = useMemo(
        () => ({ campaignId, isDM, room, bridge }),
        [campaignId, isDM, room, bridge]
    );

    return (
        <CallControlsContext.Provider value={controls}>
            <CallPresenceContext.Provider value={presence}>
                <CallSessionContext.Provider value={session}>
                    <CallCamerasContext.Provider value={cameras}>
                        {children}
                    </CallCamerasContext.Provider>
                    <ToastHost toasts={toasts} onDismiss={dismiss} />
                </CallSessionContext.Provider>
            </CallPresenceContext.Provider>
        </CallControlsContext.Provider>
    );
}
