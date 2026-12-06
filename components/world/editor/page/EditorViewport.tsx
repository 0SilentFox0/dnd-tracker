'use client';

import { useTranslations } from 'next-intl';

import { EditorBuildHud } from './EditorBuildHud';
import { EditorBuildMap } from './EditorBuildMap';
import { EditorHeroEyesMap } from './EditorHeroEyesMap';
import { EditorLegends } from './EditorLegends';
import type { EditorPage } from './types';

import { Button } from '@/components/ui/button';
import { WorldCrumbs } from '@/components/world/nav/WorldCrumbs';
import { WorldSceneHeading } from '@/components/world/nav/WorldJourneyHud';
import type { PickedCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/world';

export function EditorViewport({
    page,
    d,
    card,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    card: PickedCard | undefined;
}) {
    const t = useTranslations('world');

    const { editor } = page;

    const { eyes, drawing } = editor.tools;

    const { full } = editor.view.fullscreen;

    const crumbMaps = eyes.asHeroId
        ? (eyes.view.data?.maps ?? [])
        : (editor.data.maps.data ?? []);

    return (
        <div
            className={
                full
                    ? 'fixed inset-0 z-50 h-dvh bg-black'
                    : 'world-game-viewport relative'
            }
            data-tour="world.map"
            role={full ? 'region' : undefined}
            aria-label={full ? t('zoom.fullscreen') : undefined}
        >
            <WorldSceneHeading>
                <span data-tour="world.crumbs">
                    <WorldCrumbs
                        maps={crumbMaps}
                        mapId={d.map.id}
                        onOpen={editor.actions.openMap}
                    />
                </span>
            </WorldSceneHeading>
            {eyes.asHeroId ? (
                <EditorHeroEyesMap page={page} />
            ) : (
                <EditorBuildMap page={page} d={d} card={card} />
            )}
            <EditorLegends page={page} />
            {!eyes.asHeroId && <EditorBuildHud page={page} d={d} />}
            {drawing.tool === 'zone' && drawing.draft.length > 0 ? (
                <div className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 gap-2">
                    <Button
                        size="sm"
                        disabled={drawing.draft.length < 3}
                        onClick={drawing.finish}
                    >
                        {t('toolbar.done')}
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={drawing.cancel}
                    >
                        {t('toolbar.cancel')}
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
