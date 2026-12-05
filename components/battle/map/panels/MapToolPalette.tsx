'use client';

import { Fragment, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft } from 'lucide-react';

import {
    BACKGROUND_ICON,
    type BrushTool,
    EDGE_TOOLS,
    FOG_ICON,
    MOTION_ICON,
    PLACE_ICON,
    STATE_EDGE_IDS,
    TERRAIN_TOOLS,
    UPDATE_ICON,
    ZONE_TOOLS,
} from './palette-tools';

import { ToolTile } from '@/components/battle/dm/tools/ToolTile';
import { modeUiOf } from '@/components/battle/modes';
import { HUD_GLASS, HudIconButton } from '@/components/hud';
import { type BattleMapScene, useDmToolsLayout } from '@/lib/hooks/battle';
import { useCoarsePointer } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import { activeModeWithConfig } from '@/lib/utils/battle/modes';

interface MapToolPaletteProps {
    scene: BattleMapScene;
    mode: DmToolsMode;
    inUse: ReadonlySet<DmToolId>;
    phone: boolean;
}

export function MapToolPalette({
    scene,
    mode,
    inUse,
    phone,
}: MapToolPaletteProps) {
    const t = useTranslations('battleDm.palette');

    const tSetup = useTranslations('battleSetup.map');

    const tUpdate = useTranslations('battle.map.update');

    const { paletteOpen, setPaletteOpen } = useDmToolsLayout();

    const touch = useCoarsePointer();

    const {
        placement,
        terrainTool,
        fogTool,
        backgroundTool,
        motionTool,
        modeTools,
        mapUpdate,
    } = scene;

    const ui = modeUiOf(scene.map);

    const shown = new Set(visibleTools('map', mode, inUse).map((x) => x.id));

    const edgesInMode = !!activeModeWithConfig(scene.map);

    const edgeHint = (id: DmToolId) =>
        edgesInMode
            ? tSetup('edgesDisabledMode')
            : scene.edgesLinked && !STATE_EDGE_IDS.includes(id)
              ? tSetup('edgesLinked')
              : undefined;

    if (!placement || !terrainTool) return null;

    if (!paletteOpen)
        return (
            <div
                className={cn(
                    HUD_GLASS,
                    'pointer-events-auto z-20 rounded-xl p-0.5',
                    phone ? 'relative' : 'absolute top-14 left-3'
                )}
            >
                <HudIconButton
                    aria-label={t('show')}
                    title={t('show')}
                    onClick={() => setPaletteOpen(true)}
                    className="size-8 rounded-lg bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] text-[var(--ink)] pointer-coarse:min-h-8 pointer-coarse:min-w-8"
                >
                    <PLACE_ICON className="size-4" aria-hidden />
                </HudIconButton>
            </div>
        );

    const brushTile = ({ id, icon, brush }: BrushTool, edge = false) => {
        if (!shown.has(id)) return null;

        const hint = edge ? edgeHint(id) : undefined;

        const active = terrainTool.active && terrainTool.brush.kind === brush;

        return (
            <ToolTile
                key={id}
                tool={id}
                icon={icon}
                compact
                active={active}
                disabled={!!hint}
                disabledHint={hint}
                onClick={() =>
                    active
                        ? terrainTool.close()
                        : terrainTool.selectBrush(brush)
                }
            />
        );
    };

    const groups: ReactNode[][] = [
        [
            shown.has('place') && (
                <ToolTile
                    key="place"
                    tool="place"
                    icon={PLACE_ICON}
                    compact
                    active={placement.active}
                    onClick={placement.toggle}
                />
            ),
        ],
        ui?.hidesTerrain
            ? []
            : [
                  ...TERRAIN_TOOLS.map((tool) => brushTile(tool)),
                  ...ZONE_TOOLS.map((tool) => brushTile(tool)),
              ],
        ui?.hidesTerrain || touch
            ? []
            : EDGE_TOOLS.map((tool) => brushTile(tool, true)),
        [
            shown.has('fog') && fogTool && (
                <ToolTile
                    key="fog"
                    tool="fog"
                    icon={FOG_ICON}
                    compact
                    active={fogTool.active}
                    onClick={fogTool.toggle}
                />
            ),
            shown.has('background') && backgroundTool && (
                <ToolTile
                    key="background"
                    tool="background"
                    icon={BACKGROUND_ICON}
                    compact
                    active={backgroundTool.active}
                    onClick={backgroundTool.toggle}
                />
            ),
            shown.has('motion') && motionTool && (
                <ToolTile
                    key="motion"
                    tool="motion"
                    icon={MOTION_ICON}
                    compact
                    active={motionTool.active}
                    onClick={motionTool.toggle}
                />
            ),
            shown.has('updateMap') && mapUpdate && (
                <ToolTile
                    key="updateMap"
                    tool="updateMap"
                    icon={UPDATE_ICON}
                    compact
                    disabled={!mapUpdate.available || mapUpdate.pending}
                    disabledHint={tUpdate('upToDate')}
                    onClick={() => void mapUpdate.run()}
                />
            ),
            shown.has('modeTools') && !phone && modeTools && ui?.Toolbar && (
                <ui.Toolbar key="mode" tools={modeTools.raw} tall={false} />
            ),
        ],
    ]
        .map((group) => group.filter(Boolean))
        .filter((group) => group.length > 0);

    return (
        <div
            data-tour="battle.map-tools"
            role="toolbar"
            aria-label={t('title')}
            className={cn(
                HUD_GLASS,
                'pointer-events-auto z-20 flex items-center gap-1 p-0.5',
                phone
                    ? 'relative w-fit max-w-full flex-row flex-wrap rounded-xl *:shrink-0 motion-safe:animate-[motion-reveal-from-start_var(--motion-slow)_var(--ease-out)]'
                    : 'absolute top-14 left-3 max-h-[calc(100%-14.5rem)] flex-col overflow-y-auto rounded-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2'
            )}
        >
            <HudIconButton
                aria-label={t('hide')}
                title={t('hide')}
                onClick={() => setPaletteOpen(false)}
                className="size-8 shrink-0 text-[var(--ink)] hover:bg-white/10 pointer-coarse:min-h-8 pointer-coarse:min-w-8"
            >
                <ChevronLeft className="size-4" aria-hidden />
            </HudIconButton>
            {groups.map((group, i) => (
                <Fragment key={i}>
                    {i > 0 && (
                        <span
                            aria-hidden
                            className={cn(
                                'shrink-0 bg-white/15',
                                phone ? 'mx-0.5 h-5 w-px' : 'my-0.5 h-px w-6'
                            )}
                        />
                    )}
                    {group}
                </Fragment>
            ))}
        </div>
    );
}
