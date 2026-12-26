'use client';

import {
    createContext,
    memo,
    type PointerEvent,
    type ReactNode,
    useContext,
    useId,
    useMemo,
} from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Map as MapIcon } from 'lucide-react';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { DEFAULT_MAP_BACKGROUND } from '@/lib/constants/battle';
import { ParticipantSide } from '@/lib/constants/battle';
import { useLoadedAspect } from '@/lib/hooks/battle';
import { createStorageFlag, useStorageValue } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    backgroundBox,
    cellCenter,
    cellKey,
    gridOf,
    type GridWindow,
    mapSize,
    regionFillPath,
    showsBackground,
    UNIT,
} from '@/lib/utils/battle/grid';
import { clamp } from '@/lib/utils/common/clamp';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridKind } from '@/types/battle/grid';

const phoneOpen = createStorageFlag('battle-map-minimap-phone', false);

const desktopOpen = createStorageFlag('battle-map-minimap-desktop', true);

const MINIMAP_MIN_SLOT_H = 214;

interface Viewport {
    x: number;
    y: number;
    w: number;
    h: number;
}

interface PanelProps {
    map: BattleMapConfig;
    win: GridWindow;
    participants: BattleParticipant[];
    onPick(nx: number, ny: number): void;
    hiddenCells?: Iterable<string> | null;
    layout: { phone: boolean; rotated?: boolean };
}

const ViewportContext = createContext<Viewport | null>(null);

/** The camera moves every frame: only the viewport rectangle follows it, the panel stays. */
export function MapMinimap({
    viewport,
    ...panel
}: PanelProps & { viewport: Viewport }) {
    return (
        <ViewportContext.Provider value={viewport}>
            <MinimapPanel {...panel} />
        </ViewportContext.Provider>
    );
}

function MinimapViewportRect({ cols, rows }: { cols: number; rows: number }) {
    const viewport = useContext(ViewportContext);

    return (
        viewport && (
            <rect
                x={viewport.x * cols}
                y={viewport.y * rows}
                width={viewport.w * cols}
                height={viewport.h * rows}
                fill="rgba(255,255,255,.08)"
                stroke="#fff"
                strokeWidth=".08"
                vectorEffect="non-scaling-stroke"
            />
        )
    );
}

function MinimapTokens({
    participants,
    grid,
    win,
}: Pick<PanelProps, 'participants' | 'win'> & { grid: GridKind }) {
    const hex = grid === 'hex';

    return participants.map((participant) => {
        const point = participant.battleData.position;

        if (!point) return null;

        const size = hex
            ? 1
            : clamp(participant.combatStats.gridSize ?? 1, 1, 3);

        const hexCentre = hex ? cellCenter(point, grid) : null;

        const centre = hexCentre
            ? { x: hexCentre.x / UNIT, y: hexCentre.y / UNIT }
            : { x: point.x + size / 2, y: point.y + size / 2 };

        return (
            <circle
                key={participant.basicInfo.id}
                data-minimap-participant={participant.basicInfo.id}
                cx={centre.x - win.x}
                cy={centre.y - win.y}
                r={Math.max(0.12, size * 0.16)}
                fill={
                    participant.basicInfo.side === ParticipantSide.ALLY
                        ? 'var(--ally)'
                        : 'var(--enemy)'
                }
            />
        );
    });
}

function MinimapScene({
    map,
    win,
    rotated,
    participants,
    hiddenCells,
    picture,
}: Pick<PanelProps, 'map' | 'win' | 'participants' | 'hiddenCells'> & {
    rotated: boolean;
    picture: { src: string; box: ReturnType<typeof backgroundBox> } | null;
}) {
    const grid = gridOf(map);

    const blocked = useMemo(
        () => (map.blocked?.length ? regionFillPath(map.blocked, grid) : ''),
        [map.blocked, grid]
    );

    const fog = useMemo(
        () => (hiddenCells ? regionFillPath(hiddenCells, grid) : ''),
        [hiddenCells, grid]
    );

    const clipId = `minimap-cells-${useId().replace(/:/g, '')}`;

    // the fog path covers cells only; a hex map has half cells around them
    const cellsPath = useMemo(
        () =>
            hiddenCells
                ? regionFillPath(
                      Array.from({ length: map.cols * map.rows }, (_, i) =>
                          cellKey({
                              x: i % map.cols,
                              y: Math.floor(i / map.cols),
                          })
                      ),
                      grid
                  )
                : '',
        [hiddenCells, map.cols, map.rows, grid]
    );

    const onCells = `translate(${-win.x} ${-win.y}) scale(${1 / UNIT})`;

    return (
        <g
            transform={
                rotated ? `translate(${win.rows} 0) rotate(90)` : undefined
            }
        >
            {cellsPath && (
                <clipPath id={clipId}>
                    <path d={cellsPath} transform={onCells} />
                </clipPath>
            )}
            {picture && (
                <g clipPath={cellsPath ? `url(#${clipId})` : undefined}>
                    <image
                        href={picture.src}
                        x={picture.box.left - win.x}
                        y={picture.box.top - win.y}
                        width={picture.box.width}
                        height={picture.box.height}
                        preserveAspectRatio="none"
                    />
                </g>
            )}
            <rect
                x="0"
                y="0"
                width={win.cols}
                height={win.rows}
                fill="#292522"
                opacity=".65"
            />
            {blocked && <path d={blocked} transform={onCells} fill="#080706" />}
            <MinimapTokens participants={participants} grid={grid} win={win} />
            {fog && (
                <path
                    d={fog}
                    data-minimap-fog
                    transform={onCells}
                    fill="#000"
                />
            )}
        </g>
    );
}

const SHELL_AT = {
    slot: 'pointer-events-auto relative shrink-0',
    phone: 'absolute top-[7rem] right-2',
    desktop: 'absolute top-2 right-2',
};

/** Where the map sits: inline, folded to its button, or behind a popup in a low block */
function MinimapShell({
    popup,
    placed,
    expanded,
    onExpand,
    children,
}: {
    popup: boolean;
    placed: keyof typeof SHELL_AT;
    expanded: boolean;
    onExpand: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('battle.map.camera');

    if (popup)
        return (
            <Popover>
                <PopoverTrigger asChild>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t('minimapShow')}
                        className="pointer-events-auto shrink-0 border border-white/20 bg-black/75 shadow-lg"
                    >
                        <MapIcon />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">{children}</PopoverContent>
            </Popover>
        );

    return (
        <div className={cn('z-30', SHELL_AT[placed])}>
            {!expanded ? (
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t('minimapShow')}
                    onClick={onExpand}
                    className="border border-white/20 bg-black/75 shadow-lg"
                >
                    <MapIcon />
                </Button>
            ) : (
                children
            )}
        </div>
    );
}

const MinimapPanel = memo(function MinimapPanel({
    map,
    win: cellWin,
    participants,
    onPick,
    hiddenCells,
    layout: { phone, rotated = false },
}: PanelProps) {
    const t = useTranslations('battle.map.camera');

    const grid = gridOf(map);

    const hex = grid === 'hex';

    const hexSpan = hex ? mapSize(map, grid) : null;

    const win: GridWindow = hexSpan
        ? {
              x: 0,
              y: 0,
              cols: hexSpan.width / UNIT,
              rows: hexSpan.height / UNIT,
          }
        : cellWin;

    const store = phone ? phoneOpen : desktopOpen;

    const expanded = useStorageValue(store, phone ? false : true);

    const slot = useHudSlot();

    // below this height the zoom buttons and the map do not fit the block together
    const popup = !!slot && slot.px.h < MINIMAP_MIN_SLOT_H;

    const maxSide = phone ? 120 : 160;

    const vbW = rotated ? win.rows : win.cols;

    const vbH = rotated ? win.cols : win.rows;

    const width = Math.round(maxSide * Math.min(1, vbW / vbH));

    const height = Math.round(maxSide * Math.min(1, vbH / vbW));

    const hasBackground = showsBackground(map, true);

    const src = toMediaUrl(map.background ?? DEFAULT_MAP_BACKGROUND);

    const { aspect, imgProps } = useLoadedAspect(hasBackground ? src : null);

    const background = backgroundBox(map, 1, aspect, grid);

    const pick = (e: PointerEvent<SVGSVGElement>) => {
        e.stopPropagation();
        e.preventDefault();

        const rect = e.currentTarget.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        onPick(
            clamp((e.clientX - rect.left) / rect.width, 0, 1),
            clamp((e.clientY - rect.top) / rect.height, 0, 1)
        );
    };

    return (
        <MinimapShell
            popup={popup}
            placed={slot ? 'slot' : phone ? 'phone' : 'desktop'}
            expanded={expanded}
            onExpand={() => store.set(true)}
        >
                <div className="relative overflow-hidden rounded-lg border border-white/30 bg-black/80 p-1 shadow-lg">
                    <Image
                        src={src}
                        alt=""
                        width={1}
                        height={1}
                        className="hidden"
                        {...imgProps}
                    />
                    {!popup && (
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('minimapHide')}
                            onClick={() => store.set(false)}
                            className="absolute top-1 right-1 z-10 bg-black/70"
                        >
                            <MapIcon />
                        </Button>
                    )}
                    <svg
                        data-map-minimap
                        role="img"
                        aria-label={t('minimap')}
                        viewBox={`0 0 ${vbW} ${vbH}`}
                        width={width}
                        height={height}
                        preserveAspectRatio="none"
                        onPointerDown={pick}
                        className="block cursor-crosshair touch-none"
                    >
                        <MinimapScene
                            map={map}
                            win={win}
                            rotated={rotated}
                            participants={participants}
                            hiddenCells={hiddenCells}
                            picture={
                                hasBackground ? { src, box: background } : null
                            }
                        />
                        <MinimapViewportRect cols={vbW} rows={vbH} />
                    </svg>
                </div>
        </MinimapShell>
    );
});
