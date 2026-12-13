'use client';

import { type KeyboardEvent, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft } from 'lucide-react';

import {
    buildPaletteGroups,
    type PaletteGroupId,
} from './palette/palette-groups';
import { focusFirstItem, focusGroup, onPaletteKey } from './palette/palette-keys';
import { PaletteFlyout } from './palette/PaletteFlyout';
import { PaletteGroupButton } from './palette/PaletteGroupButton';
import { PaletteItemButton } from './palette/PaletteItemButton';
import { LOOK_NAME_KEYS, PLACE_ICON, STATE_EDGE_IDS } from './palette-tools';

import { modeUiOf } from '@/components/battle/modes';
import { HUD_GLASS, HudIconButton } from '@/components/hud';
import {
    type BattleMapScene,
    useDmToolsLayout,
    usePaletteFlyout,
} from '@/lib/hooks/battle';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';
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

    const tDm = useTranslations('battleDm');

    const tSetup = useTranslations('battleSetup.map');

    const tUpdate = useTranslations('battle.map.update');

    const tMaps = useTranslator('maps');

    const { paletteOpen, setPaletteOpen } = useDmToolsLayout();

    const touch = useCoarsePointer();

    const root = useRef<HTMLDivElement>(null);

    const flyout = usePaletteFlyout<PaletteGroupId>(root);

    const viaKey = useRef(false);

    const { open } = flyout;

    useEffect(() => {
        if (open && viaKey.current && root.current)
            focusFirstItem(root.current, open);

        viaKey.current = false;
    }, [open]);

    const edgesInMode = !!activeModeWithConfig(scene.map);

    const edgeHint = (id: DmToolId) =>
        edgesInMode
            ? tSetup('edgesDisabledMode')
            : scene.edgesLinked && !STATE_EDGE_IDS.includes(id)
              ? tSetup('edgesLinked')
              : undefined;

    if (!scene.placement || !scene.terrainTool) return null;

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
                    className="rounded-lg bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] text-[var(--ink)] pointer-coarse:min-h-8 pointer-coarse:min-w-8"
                >
                    <PLACE_ICON className="size-4" aria-hidden />
                </HudIconButton>
            </div>
        );

    const groups = buildPaletteGroups(scene, {
        shown: new Set(visibleTools('map', mode, inUse).map((x) => x.id)),
        phone,
        touch,
        ui: modeUiOf(scene.map),
        labels: {
            place: tDm('tools.place.name'),
            draw: tSetup('groups.draw'),
            edges: tSetup('panels.edges'),
            environment: tSetup('groups.environment'),
            look: tSetup('panels.look'),
            map: tSetup('groups.map'),
            mode: tSetup('panels.mode'),
        },
        hints: {
            edge: edgeHint,
            upToDate: tUpdate('upToDate'),
            look: {
                lookPaint: tMaps(LOOK_NAME_KEYS.lookPaint),
                lookLamps: tMaps(LOOK_NAME_KEYS.lookLamps),
            },
        },
    });

    const direct = (g: (typeof groups)[number]) =>
        g.items.length === 1 && !g.custom;

    const picked = (id: PaletteGroupId) => () => {
        flyout.close();

        if (root.current) focusGroup(root.current, id);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
        viaKey.current = onPaletteKey(e, {
            phone,
            open,
            toggle: (id) => flyout.toggle(id as PaletteGroupId),
        });
    };

    const flyoutOf = (g: (typeof groups)[number]) =>
        direct(g) ? null : (
            <PaletteFlyout
                key={g.id}
                group={g}
                phone={phone}
                open={open === g.id}
                onPicked={picked(g.id)}
            />
        );

    return (
        <div
            ref={root}
            data-tour="battle.map-tools"
            role="toolbar"
            aria-label={t('title')}
            onKeyDown={onKeyDown}
            className={cn(
                HUD_GLASS,
                'pointer-events-auto z-20 flex items-center gap-1 p-0.5',
                phone
                    ? 'relative w-fit max-w-full flex-row flex-wrap rounded-xl *:shrink-0 motion-safe:animate-[motion-reveal-from-start_var(--motion-slow)_var(--ease-out)]'
                    : 'absolute top-14 left-3 flex-col rounded-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2'
            )}
        >
            <HudIconButton
                aria-label={t('hide')}
                title={t('hide')}
                onClick={() => setPaletteOpen(false)}
                className="shrink-0 text-[var(--ink)] hover:bg-white/10 pointer-coarse:min-h-8 pointer-coarse:min-w-8"
            >
                <ChevronLeft className="size-4" aria-hidden />
            </HudIconButton>
            {groups.map((g) => (
                <span key={g.id} className="relative">
                    {direct(g) ? (
                        <PaletteItemButton item={g.items[0]} />
                    ) : (
                        <PaletteGroupButton
                            group={g}
                            activeIcon={g.items.find((i) => i.active)?.icon}
                            expanded={open === g.id}
                            phone={phone}
                            onClick={() => flyout.toggle(g.id)}
                        />
                    )}
                    {!phone && flyoutOf(g)}
                </span>
            ))}
            {phone && groups.map(flyoutOf)}
        </div>
    );
}
