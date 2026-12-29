'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { editorFilters } from './editor-filters';
import { EditorBuildHud } from './EditorBuildHud';
import { EditorBuildMap } from './EditorBuildMap';
import { EditorHeroEyesMap } from './EditorHeroEyesMap';
import { EditorViewControls } from './EditorViewControls';
import type { EditorHud, EditorPage } from './types';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { Button } from '@/components/ui/button';
import { WorldToolbar } from '@/components/world/editor/WorldToolbar';
import { WorldHud } from '@/components/world/hud/WorldHud';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldSceneHeading } from '@/components/world/nav/WorldJourneyHud';
import { useWorldControlsLayout } from '@/lib/hooks/world';
import type { PickedCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorViewport({
    page,
    d,
    card,
    treeShown,
    hud,
    children,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    card: PickedCard | undefined;
    treeShown: boolean;
    hud: EditorHud;
    /** Side panels: inside the layer that goes full screen, or it would cover them */
    children?: ReactNode;
}) {
    const t = useTranslations('world');

    const tc = useTranslations('common.actions');

    const { editor, isDesktop } = page;

    const { eyes, drawing, mode, snap } = editor.tools;

    const { dialogs } = editor;

    const layout = useWorldControlsLayout(isDesktop, !isDesktop);

    const { areaRef, probeRef, grid, lists, onDemandClose } = hud;

    const { full } = editor.view.fullscreen;

    const crumbMaps = eyes.asHeroId
        ? (eyes.view.data?.maps ?? [])
        : (editor.data.maps.data ?? []);

    const crumbs = {
        maps: crumbMaps,
        mapId: d.map.id,
        onOpen: editor.actions.openMap,
    };

    return (
        <div
            ref={areaRef}
            className={
                full
                    ? 'fixed inset-0 z-50 h-dvh bg-black'
                    : 'world-game-viewport relative'
            }
            data-tour="world.map"
            role={full ? 'region' : undefined}
            aria-label={full ? t('zoom.fullscreen') : undefined}
        >
            <WorldHud
                grid={grid}
                probeRef={probeRef}
                onDemandClose={onDemandClose}
            >
                <InHudHost
                    id="crumbs"
                    copy={
                        <WorldSceneHeading copy>
                            <WorldCrumbs {...crumbs} />
                        </WorldSceneHeading>
                    }
                >
                    <WorldSceneHeading>
                        <span data-tour="world.crumbs">
                            <WorldCrumbs {...crumbs} />
                        </span>
                    </WorldSceneHeading>
                </InHudHost>
                {eyes.asHeroId ? (
                    <EditorHeroEyesMap page={page} hud={hud} />
                ) : (
                    <EditorBuildMap page={page} d={d} card={card} />
                )}
                <InHudHost id="tools">
                    <WorldToolbar
                        drawing={drawing}
                        mode={mode.value}
                        snap={snap}
                        readOnly={!!eyes.asHeroId}
                        filters={editorFilters(page)}
                        layout={layout.tools}
                        onSettings={() => {
                            editor.selected.select(null);
                            dialogs.details.set(true);
                        }}
                    />
                </InHudHost>
                <InHudHost id="view">
                    <EditorViewControls
                        page={page}
                        treeShown={treeShown}
                        lists={lists}
                        layout={layout.view}
                    />
                </InHudHost>
                {!eyes.asHeroId && <EditorBuildHud page={page} d={d} hud={hud} />}
                {drawing.tool === 'zone' && drawing.draft.length > 0 ? (
                    <div className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 gap-2">
                        <Button
                            disabled={drawing.draft.length < 3}
                            onClick={drawing.finish}
                        >
                            {t('toolbar.done')}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={drawing.cancel}
                        >
                            {tc('cancel')}
                        </Button>
                    </div>
                ) : null}
                {children}
            </WorldHud>
        </div>
    );
}
