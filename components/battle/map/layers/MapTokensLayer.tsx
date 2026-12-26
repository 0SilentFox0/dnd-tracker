import { type CSSProperties, useCallback, useMemo, useState } from 'react';

import { StageSheet } from '../stage/StageSheet';
import { MapHitFloat } from '../tokens/MapHitFloat';
import { MapToken } from '../tokens/MapToken';
import { MapTokenHud } from '../tokens/MapTokenHud';
import {
    MIN_LINE_BOX_PX,
    tokenBoxPx,
    tokenPortraitPx,
    tokenRim,
} from '../tokens/token-box';
import type { PlacedToken } from '../tokens/useMapStageTokens';
import { useMapZoom } from './map-zoom-context';

import { useTokenCameraFeeds } from '@/lib/hooks/call';
import { useIsMobile } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { isDormant } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleMapActions, BattleMapView } from '@/types/battle/grid';

export interface MapTokensLayerState {
    /** see `StageSheet` */
    detail: number;
    rotated: boolean;
    painting: boolean;
    passAll: boolean;
    movingId: string | null;
}

export interface MapTokensLayerHandlers {
    onTokenClick: (id: string) => unknown;
    onTokenHover: (id: string | null) => void;
}

interface Props {
    placed: PlacedToken[];
    view?: BattleMapView;
    actions?: BattleMapActions;
    state: MapTokensLayerState;
    handlers: MapTokensLayerHandlers;
}

const sheetStyle = (zoom: number, painting: boolean) =>
    ({
        '--token-rim': tokenRim(zoom),
        ...(painting && { opacity: 0.35 }),
    }) as CSSProperties;

export function MapTokensLayer({
    placed,
    view,
    actions,
    state,
    handlers,
}: Props) {
    const { detail, rotated, painting, passAll, movingId } = state;

    const { onTokenClick, onTokenHover } = handlers;

    const modeView = view?.mode;

    const phone = useIsMobile();

    const zoom = useMapZoom();

    const candidates = useCallback(
        () =>
            placed.map(({ p, placement }) => ({
                participant: p,
                portraitPx: tokenPortraitPx(placement, phone) * zoom,
            })),
        [placed, phone, zoom]
    );

    const cameras = useTokenCameraFeeds(
        candidates,
        view?.currentId ?? null
    );

    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const onHover = useCallback(
        (id: string | null) => {
            setHoveredId(id);
            onTokenHover(id);
        },
        [onTokenHover]
    );

    const tokenHandlers = useMemo(
        () => ({ click: onTokenClick, hover: painting ? undefined : onHover }),
        [onTokenClick, painting, onHover]
    );

    return (
        <StageSheet
            detail={detail}
            layer={10}
            className="pointer-events-none"
        >
        <div
            data-map-tokens
            className={cn(rotated && '*:-rotate-90')}
            style={sheetStyle(zoom, painting)}
        >
            {placed.map(({ p, placement }, index) => (
                <MapToken
                    index={index}
                    key={p.basicInfo.id}
                    participant={p}
                    placement={placement}
                    selected={view?.selectedId === p.basicInfo.id}
                    current={view?.currentId === p.basicInfo.id}
                    on={tokenHandlers}
                    passThrough={passAll || movingId === p.basicInfo.id}
                    impact={view?.impactFor?.(p.basicInfo.id)}
                    effects={view?.effects?.get(p.basicInfo.id)}
                    dormant={!!modeView?.showDormant && isDormant(p)}
                    camera={cameras.get(p.basicInfo.id)}
                />
            ))}
            {!view?.hideHud &&
                placed.map(({ p, placement }) => {
                    const id = p.basicInfo.id;

                    const tiny =
                        tokenBoxPx(placement) * zoom < MIN_LINE_BOX_PX;

                    if (tiny && view?.returnId !== id) return null;

                    const hud = view?.hud?.get(id);

                    return (
                        <MapTokenHud
                            key={`hud:${id}`}
                            participant={p}
                            placement={
                                hoveredId === id
                                    ? { ...placement, hovered: true }
                                    : placement
                            }
                            exact={hud?.exact ?? false}
                            raised={
                                view?.selectedId === id ||
                                view?.currentId === id
                            }
                            impact={view?.impactFor?.(id)}
                            effects={view?.effects?.get(id)}
                            onReturn={
                                view?.returnId === id
                                    ? actions?.onReturn
                                    : undefined
                            }
                        />
                    );
                })}
            {placed.map(({ p, placement }) => (
                <MapHitFloat
                    key={`float:${p.basicInfo.id}`}
                    participant={p}
                    placement={placement}
                    impact={view?.impactFor?.(p.basicInfo.id)}
                />
            ))}
        </div>
        </StageSheet>
    );
}
