'use client';

import { useTranslations } from 'next-intl';
import { Mic, MicOff, PhoneOff, ScanFace, Video, VideoOff } from 'lucide-react';

import { HudToolTile } from '@/components/hud';
import { CALL_MUTE_KEY, CALL_TOKEN_CAMS_KEY } from '@/lib/constants/call';
import {
    useCall,
    useCallPresence,
    useCallSession,
    useTokenCams,
} from '@/lib/hooks/call';
import { PLAN_UPSELL_EVENT } from '@/lib/utils/billing/upsell';

export function CallControlButtons() {
    const t = useTranslations('call');

    const { video, toggleMic, toggleCamera, leave } = useCall();

    const { micOn, cameraOn } = useCallPresence();

    const { isDM } = useCallSession();

    const tokenCams = useTokenCams();

    const onCamera = () => {
        if (video) return toggleCamera();

        window.dispatchEvent(
            new CustomEvent(PLAN_UPSELL_EVENT, { detail: t('cameraLocked.dm') })
        );
    };

    return (
        <div className="flex items-center gap-1">
            <HudToolTile
                variant="compact"
                label={{
                    name: micOn ? t('mic.on') : t('mic.off'),
                    hotkey: CALL_MUTE_KEY.replace('Key', ''),
                }}
                icon={micOn ? Mic : MicOff}
                state={{ active: micOn }}
                onClick={toggleMic}
            />
            <HudToolTile
                variant="compact"
                label={{ name: cameraOn ? t('camera.on') : t('camera.off') }}
                icon={cameraOn ? Video : VideoOff}
                state={{
                    active: cameraOn,
                    disabled: !video && !isDM,
                    disabledHint: t('cameraLocked.player'),
                }}
                onClick={onCamera}
            />
            {video && (
                <HudToolTile
                    variant="compact"
                    label={{
                        name: tokenCams.enabled
                            ? t('tokenCams.hide')
                            : t('tokenCams.show'),
                        hotkey: CALL_TOKEN_CAMS_KEY.replace('Key', ''),
                    }}
                    icon={ScanFace}
                    state={{ active: tokenCams.enabled }}
                    onClick={tokenCams.toggle}
                />
            )}
            <HudToolTile
                variant="compact"
                label={{ name: t('leave') }}
                icon={PhoneOff}
                state={{ danger: true }}
                onClick={() => leave('user')}
            />
        </div>
    );
}
