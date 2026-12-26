'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { PlacementAnnouncement } from './PlacementAnnouncement';
import { previewParticipantsOf, slotFaces } from './previewParticipants';
import { UnplacedTray } from './UnplacedTray';
import { ZoneToolbar } from './ZoneToolbar';

import { BattleMap } from '@/components/battle/map';
import { HudButton, HudToolbar } from '@/components/hud';
import {
    type PlacementTiles,
    type useBattlePlacement,
    usePlacementInput,
    usePlacementView,
    usePlacementZones,
} from '@/lib/hooks/battles';
import { isPreviewSafeBackground } from '@/lib/utils/battle/grid';
import type { StartSlot } from '@/lib/utils/battle/placement';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { SetupCharacter, SetupUnit } from '@/types/battle/setup';

type Placement = ReturnType<typeof useBattlePlacement>;

interface PlacementStepProps {
    placement: Placement;
    map: BattleMapConfig | null;
    tiles?: PlacementTiles | null;
    roster: { units: SetupUnit[]; characters: SetupCharacter[] };
    sizeOf: (slot: StartSlot) => number;
    setZones: (zones: BattleMapConfig['startZones']) => void;
    /** false while the library map or its tiles are still loading: auto placement could land on a wall */
    ready: boolean;
}

const EDITING = { showBlocked: true, dmView: true } as const;

const ZONE_EDITING = { ...EDITING, strokeTool: true } as const;

const BASE_LOOK = { className: 'h-full', hideCameraControls: false } as const;

export function PlacementStep({
    placement,
    map,
    tiles,
    roster,
    sizeOf,
    setZones,
    ready,
}: PlacementStepProps) {
    const t = useTranslations('battleSetup.placement');

    const { slots, positions, unplaced, selected, outOfMap } = placement;

    const faces = useMemo(() => slotFaces(slots, roster), [slots, roster]);

    const previewMap = useMemo(
        () =>
            map &&
            (map.background === null || isPreviewSafeBackground(map.background)
                ? map
                : { ...map, background: null }),
        [map]
    );

    const look = useMemo(
        () =>
            tiles
                ? {
                      ...BASE_LOOK,
                      tiles: {
                          mapId: tiles.mapId,
                          version: tiles.version,
                          seed: tiles.mapId,
                          chunks: tiles.chunks,
                          assets: {},
                      },
                  }
                : BASE_LOOK,
        [tiles]
    );

    const participants = useMemo(
        () => previewParticipantsOf({ slots, positions, faces, sizeOf }),
        [slots, positions, faces, sizeOf]
    );

    const input = usePlacementInput({
        placement,
        map: map ?? { cols: 0, rows: 0 },
    });

    const zones = usePlacementZones({
        map: map ?? { cols: 0, rows: 0 },
        setZones,
    });

    const { zoning, hint, view, actions, wrapper } = usePlacementView({
        placement,
        input,
        zones,
        startZones: map?.startZones,
    });

    if (!previewMap || slots.length === 0)
        return (
            <p className="text-sm text-hud-muted">
                {t(previewMap ? 'needRoster' : 'needMap')}
            </p>
        );

    const placedCount = slots.length - unplaced.length;

    return (
        <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_16rem]">
            <div className="grid min-w-0 gap-2">
                <HudToolbar label={t('toolbar')}>
                    <HudButton
                        className="rounded-lg px-3 py-1.5"
                        disabled={unplaced.length === 0 || !ready}
                        onClick={placement.autoPlace}
                    >
                        {t('auto')}
                    </HudButton>
                    <HudButton
                        className="rounded-lg px-3 py-1.5"
                        disabled={placedCount === 0}
                        onClick={() => placement.clear()}
                    >
                        {t('clear')}
                    </HudButton>
                    <span className="ml-auto px-2 text-hud-muted">
                        {t('progress', {
                            placed: placedCount,
                            total: slots.length,
                        })}
                    </span>
                </HudToolbar>
                {!ready && (
                    <p role="status" className="text-xs text-hud-muted">
                        {t('autoLoading')}
                    </p>
                )}
                <ZoneToolbar zones={zones} />
                {outOfMap > 0 && (
                    <p role="status" className="text-sm text-hud-accent-fg">
                        {t('outOfMap', { count: outOfMap })}
                    </p>
                )}
                <div
                    tabIndex={0}
                    role="group"
                    aria-label={t('mapLabel')}
                    aria-describedby="placement-keys"
                    data-hint={(!zoning && hint) || undefined}
                    className="ds-inset h-[28rem] min-w-0 overflow-hidden rounded-xl md:h-[calc(100dvh-22rem)]"
                    {...wrapper}
                >
                    <BattleMap
                        map={previewMap}
                        participants={participants}
                        view={view}
                        actions={actions}
                        look={look}
                        editing={zoning ? ZONE_EDITING : EDITING}
                    />
                </div>
                <p id="placement-keys" className="text-xs text-hud-muted">
                    {t('keys')}
                </p>
                <PlacementAnnouncement
                    faces={faces}
                    zoneEvent={zoning ? zones.keyboard.event : null}
                    placedAt={input.placedAt}
                    announceCell={input.announceCell}
                    outsideZone={hint === 'outside-zone'}
                />
            </div>
            <aside
                aria-label={t('trayLabel')}
                className="ds-inset min-w-0 rounded-xl p-3"
            >
                <UnplacedTray
                    slots={unplaced}
                    faces={faces}
                    selected={selected}
                    onSelect={placement.select}
                />
            </aside>
        </div>
    );
}
