'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { previewParticipantsOf, slotFaces } from './previewParticipants';
import { UnplacedTray } from './UnplacedTray';
import { ZoneToolbar } from './ZoneToolbar';

import { BattleMap } from '@/components/battle/map';
import { HudButton, HudToolbar } from '@/components/hud';
import { START_ZONES_MAX } from '@/lib/constants/map-limits';
import {
    type PlacementTiles,
    type useBattlePlacement,
    usePlacementInput,
    usePlacementZones,
    type ZoneKeyEvent,
} from '@/lib/hooks/battles';
import { cellKey, isPreviewSafeBackground } from '@/lib/utils/battle/grid';
import type { StartSlot } from '@/lib/utils/battle/placement';
import type {
    BattleMapConfig,
    BattleMapMark,
    BattleMapView,
} from '@/types/battle-grid';
import type { SetupCharacter, SetupUnit } from '@/types/battle-setup';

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

function zoneAnnouncement(e: NonNullable<ZoneKeyEvent>) {
    switch (e.type) {
        case 'cursor':
            return ['announce.cell', { x: e.x + 1, y: e.y + 1 }] as const;
        case 'anchor':
            return [
                'zones.announce.anchor',
                { x: e.x + 1, y: e.y + 1 },
            ] as const;
        case 'added':
            return ['zones.announce.added', { w: e.w, h: e.h }] as const;
        case 'cancelled':
            return ['zones.announce.cancelled', {}] as const;
        case 'full':
            return ['zones.full', { max: START_ZONES_MAX }] as const;
    }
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

    const zoning = zones.mode !== 'off';

    const zoneKeys = zones.keyboard;

    const { cursor } = input;

    const hint = cursor && selected ? placement.hint(cursor, selected) : null;

    const selectedAt = selected ? positions[selected] : null;

    // a move mark plus currentId makes the map treat the token as movable: drag it, drop lands in onCellClick
    const view = useMemo<BattleMapView>(() => {
        if (zoning) {
            const marks = new Map<string, BattleMapMark>();

            if (zoneKeys.cursor) marks.set(cellKey(zoneKeys.cursor), 'move');

            if (zoneKeys.anchor) marks.set(cellKey(zoneKeys.anchor), 'pick');

            return { zones: map?.startZones, hideHud: true, marks };
        }

        const at = cursor ?? selectedAt;

        if (!selected || !at)
            return {
                selectedId: selected,
                zones: map?.startZones,
                hideHud: true,
            };

        const mark: BattleMapMark = selectedAt
            ? hint === 'outside-zone'
                ? 'move-danger'
                : 'move'
            : 'pick';

        return {
            selectedId: selected,
            currentId: selectedAt ? selected : null,
            marks: new Map([[cellKey(at), mark]]),
            zones: map?.startZones,
            hideHud: true,
        };
    }, [zoning, selected, selectedAt, cursor, hint, map?.startZones, zoneKeys]);

    const actions = useMemo(
        () =>
            zoning
                ? { onStroke: zones.paint }
                : {
                      onCellClick: input.map.placeAt,
                      onTokenClick: input.map.tokenClick,
                      onCellHover: input.map.hover,
                  },
        [
            zoning,
            zones.paint,
            input.map.placeAt,
            input.map.tokenClick,
            input.map.hover,
        ]
    );

    const wrapper = useMemo(
        () => (zoning ? { onKeyDown: zoneKeys.onKeyDown } : input.wrapper),
        [zoning, zoneKeys.onKeyDown, input.wrapper]
    );

    if (!previewMap || slots.length === 0)
        return (
            <p className="text-sm text-hud-muted">
                {t(previewMap ? 'needRoster' : 'needMap')}
            </p>
        );

    const { placedAt } = input;

    const zoneEvent = zoning ? zoneKeys.event : null;

    const zoneNote = zoneEvent ? zoneAnnouncement(zoneEvent) : null;

    const announcement = zoneNote
        ? t(zoneNote[0], zoneNote[1])
        : placedAt
          ? t('announce.placed', {
                name: faces.get(placedAt.key)?.name ?? '',
                x: placedAt.cell.x + 1,
                y: placedAt.cell.y + 1,
            })
          : input.announceCell
            ? t('announce.cell', {
                  x: input.announceCell.x + 1,
                  y: input.announceCell.y + 1,
              }) +
              (hint === 'outside-zone' ? ` ${t('announce.outsideZone')}` : '')
            : '';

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
                <p aria-live="polite" className="sr-only">
                    {announcement}
                </p>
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
