'use client';

import {
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useRef,
} from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronUp } from 'lucide-react';

import {
    buildPaletteGroups,
    type PaletteGroupId,
    type PaletteItem,
} from './palette/palette-groups';
import { focusFirstItem, focusGroup, onPaletteKey } from './palette/palette-keys';
import { PaletteFlyout } from './palette/PaletteFlyout';
import { PaletteGroupButton } from './palette/PaletteGroupButton';
import { PaletteItemButton } from './palette/PaletteItemButton';
import { LOOK_NAME_KEYS, PLACE_ICON, STATE_EDGE_IDS } from './palette-tools';

import { modeUiOf } from '@/components/battle/modes';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import {
    type BattleMapScene,
    useHudBlock,
    usePaletteFlyout,
} from '@/lib/hooks/battle';
import { useBindCallToolbarSlot } from '@/lib/hooks/call';
import { useCoarsePointer } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import { activeModeWithConfig } from '@/lib/utils/battle/modes';

const HANDLE_AT = {
    phone: 'hud-tool-col-phone relative',
    slot: 'relative',
    desktop: 'absolute top-[4.5rem] left-3',
};

/** The folded palette: one cell with the tool in hand */
function CollapsedPalette({
    current,
    placed,
    onShow,
    children,
}: {
    current?: PaletteItem;
    placed: keyof typeof HANDLE_AT;
    onShow: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('battleDm.palette');

    const Icon = current?.icon ?? PLACE_ICON;

    return (
        <div
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col pointer-events-auto z-20',
                HANDLE_AT[placed]
            )}
        >
            <HudButton
                aria-label={t('show')}
                title={t('show')}
                onClick={onShow}
                className={cn(
                    'hud-tool-cell pointer-coarse:min-h-0',
                    current && 'hud-frame-lit'
                )}
            >
                <Icon aria-hidden />
            </HudButton>
            {children}
        </div>
    );
}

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

    const { collapsed, allHidden, toggle } = useHudBlock('palette');

    const touch = useCoarsePointer();

    const slot = useHudSlot();

    // in the grid the call is its own block
    const callSlot = !phone && !slot;

    const row = slot?.flow === 'row';

    const bindCallSlot = useBindCallToolbarSlot();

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

    if (!scene.placement || !scene.terrainTool || allHidden) return null;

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

    if (collapsed)
        return (
            <CollapsedPalette
                current={groups.flatMap((g) => g.items).find((i) => i.active)}
                placed={phone ? 'phone' : slot ? 'slot' : 'desktop'}
                onShow={toggle}
            >
                {callSlot && (
                    <span ref={bindCallSlot} className="empty:hidden" />
                )}
            </CollapsedPalette>
        );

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
            data-flyout-open={open ? '' : undefined}
            role="toolbar"
            aria-label={t('title')}
            onKeyDown={onKeyDown}
            className={cn(
                HUD_FRAME_PANEL,
                'hud-tool-col peer/palette pointer-events-auto z-30 flex items-center',
                phone
                    ? 'hud-tool-col-phone relative w-fit max-w-full flex-row flex-wrap *:shrink-0 motion-safe:animate-[motion-reveal-from-start_var(--motion-slow)_var(--ease-out)]'
                    : slot
                      ? cn(
                            'relative max-h-full max-w-full flex-wrap content-start *:shrink-0',
                            row ? 'flex-row' : 'hud-tool-col-v flex-col'
                        )
                      : 'hud-tool-col-v absolute top-[4.5rem] left-3 flex-col motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2'
            )}
        >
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
            {callSlot && <span ref={bindCallSlot} className="empty:hidden" />}
            <HudButton
                aria-label={t('hide')}
                title={t('hide')}
                onClick={toggle}
                className="hud-tool-handle pointer-coarse:min-h-0"
            >
                {phone ? (
                    <ChevronLeft className="size-4" aria-hidden />
                ) : (
                    <ChevronUp className="size-4" aria-hidden />
                )}
            </HudButton>
        </div>
    );
}
