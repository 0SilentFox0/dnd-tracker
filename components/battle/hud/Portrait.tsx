import Image from 'next/image';

import { PortraitCamera } from './PortraitCamera';

import { ParticipantSide } from '@/lib/constants/battle';
import { cn } from '@/lib/utils';
import { isDown } from '@/lib/utils/battle/participant/state';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type { BattleParticipant } from '@/types/battle';
import type { CallCameraFeed } from '@/types/media/call';

export interface PortraitProps {
    participant: BattleParticipant;
    size?: number;
    current?: boolean;
    marks?: { me?: boolean; extra?: boolean };
    camera?: CallCameraFeed;
    className?: string;
    /** FX anchor: the row/hero portrait, or its copy in the initiative track (used only when the row is off-screen). */
    fx?: 'main' | 'track' | 'detail';
}

export function Portrait({
    participant,
    size = 40,
    current,
    marks,
    camera,
    className,
    fx,
}: PortraitProps) {
    const { avatar, name, side } = participant.basicInfo;

    const ring = side === ParticipantSide.ALLY ? 'var(--ally)' : 'var(--enemy)';

    // `--token-rim`: the map widens the rings when it is zoomed out
    const rim = (px: number) => `0 0 0 calc(${px}px * var(--token-rim, 1))`;

    return (
        <span
            data-fx-participant={fx ? participant.basicInfo.id : undefined}
            data-fx-anchor={fx && fx !== 'main' ? fx : undefined}
            className={cn(
                'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-hud-raised text-xs font-bold',
                isDown(participant) && 'brightness-50 grayscale',
                className
            )}
            style={{
                width: size,
                height: size,
                boxShadow: current
                    ? `${rim(2)} var(--bone), ${rim(4)} ${ring}`
                    : marks?.me
                      ? `0 0 0 2px ${ring}, 0 0 0 3px #000, 0 0 0 5px var(--hud-accent)`
                      : marks?.extra
                        ? `0 0 0 2px var(--hud-accent), 0 0 0 3px #000`
                        : `${rim(2)} ${ring}, ${rim(3)} #000`,
            }}
        >
            {camera ? (
                <PortraitCamera feed={camera} label={name} />
            ) : avatar ? (
                <Image
                    src={toMediaUrl(avatar)}
                    alt={name}
                    fill
                    sizes={`${size}px`}
                    className="object-cover"
                />
            ) : (
                name.slice(0, 2)
            )}
            {marks?.extra && (
                <span className="absolute -top-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full bg-hud-accent text-xs leading-none text-hud-accent-ink">
                    +
                </span>
            )}
        </span>
    );
}
