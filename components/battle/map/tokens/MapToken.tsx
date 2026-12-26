'use client';

import { type CSSProperties, memo, useMemo } from 'react';

import { portraitLayout } from '../constants';
import {
    type MapPlacement,
    routeFrames,
    tokenBoxStyle,
    tokenPortraitPx,
} from './token-box';

import { hitFlashClass, OffMapBadge, Portrait } from '@/components/battle/hud';
import { StatusAuras } from '@/components/fx/auras/StatusAuras';
import { HitFrame } from '@/components/fx/PortraitFx';
import { useHitFx, useTokenGlide } from '@/lib/hooks/battle';
import { useIsMobile } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { FxImpact } from '@/lib/utils/battle/fx';
import { isFallen } from '@/lib/utils/battle/grid';
import { isOffMap } from '@/lib/utils/battle/participant/presence/off-map';
import { isDown } from '@/lib/utils/battle/participant/state';
import { NO_EFFECTS } from '@/lib/utils/battle/view';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { CallCameraFeed } from '@/types/media/call';

export interface MapTokenProps {
    participant: BattleParticipant;
    placement: MapPlacement;
    selected?: boolean;
    current?: boolean;
    passThrough?: boolean;
    impact?: FxImpact | null;
    effects?: readonly ActiveEffect[];
    dormant?: boolean;
    camera?: CallCameraFeed;
    index?: number;
    on?: MapTokenHandlers;
}

export interface MapTokenHandlers {
    click?: (id: string) => void;
    hover?: (id: string | null) => void;
}

function MapTokenImpl({
    participant: live,
    placement,
    selected,
    current,
    passThrough,
    impact = null,
    effects = NO_EFFECTS,
    dormant,
    camera,
    index,
    on,
}: MapTokenProps) {
    const {
        change,
        shown: participant,
        shakeRef,
    } = useHitFx<HTMLButtonElement>(live, impact);

    const { box, mapSize, route } = placement;

    const phone = useIsMobile();

    const { share, drop } = portraitLayout(placement.cells ?? 1, phone);

    const frames = useMemo(
        () => routeFrames(route, { box, mapSize }),
        [route, box, mapSize]
    );

    const glideRef = useTokenGlide<HTMLDivElement>(frames);

    const { id, name } = participant.basicInfo;

    if (isFallen(participant)) return null;

    const offMap = isOffMap(participant);

    const active = !!current && !isDown(participant);

    const portraitPx = tokenPortraitPx(placement, phone);

    return (
        <div
            ref={glideRef}
            data-dormant={dormant || undefined}
            data-dimmed={placement.dimmed || offMap || undefined}
            data-token=""
            className="pointer-events-none absolute"
            style={
                {
                    ...tokenBoxStyle(box, mapSize),
                    '--i': index,
                    zIndex: isDown(participant) ? 1 : active ? 3 : 2,
                } as CSSProperties
            }
        >
            {/* eslint-disable-next-line raw-controls/no-raw-control -- shakeRef/FX anchor needs the bare element */}
            <button
                ref={shakeRef}
                type="button"
                data-ux-tile
                aria-label={name}
                data-fx-participant={id}
                data-fx-anchor="map"
                onClick={(e) => {
                    e.stopPropagation();
                    on?.click?.(id);
                }}
                onPointerEnter={on?.hover && (() => on.hover?.(id))}
                onPointerLeave={on?.hover && (() => on.hover?.(null))}
                className={cn(
                    'absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full',
                    passThrough ? 'pointer-events-none' : 'pointer-events-auto',
                    selected && 'ring-[length:calc(2px*var(--token-rim,1))]'
                )}
                style={{
                    top: `${drop * 100}%`,
                    width: `${share * 100}%`,
                    height: `${share * 100}%`,
                }}
            >
                {active && (
                    <>
                        <span
                            aria-hidden
                            data-map-token-ground
                            className="map-token-ground"
                        />
                        <span
                            aria-hidden
                            data-map-token-active
                            className="map-token-active"
                        />
                    </>
                )}
                <HitFrame change={change} />
                <span
                    key={`portrait:${change?.id ?? ''}`}
                    data-map-token-flash={
                        change
                            ? change.delta < 0
                                ? 'damage'
                                : 'heal'
                            : undefined
                    }
                    className={cn(
                        'inline-flex rounded-full',
                        hitFlashClass(change)
                    )}
                >
                    <Portrait
                        participant={participant}
                        size={portraitPx}
                        current={current}
                        camera={camera}
                    />
                </span>
                <StatusAuras effects={effects} size={portraitPx} />
            </button>
            {offMap && (
                <OffMapBadge
                    participant={participant}
                    className="absolute top-0 left-1/2 -translate-x-1/2"
                />
            )}
            {dormant && (
                <span
                    aria-hidden
                    className="map-token-z"
                    style={{
                        fontSize: Math.max(9, Math.round(portraitPx * 0.35)),
                    }}
                >
                    z
                </span>
            )}
        </div>
    );
}

export const MapToken = memo(MapTokenImpl);
