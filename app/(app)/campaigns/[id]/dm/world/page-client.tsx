'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { QueryState } from '@/components/common/states';
import { HudPage } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { TerrainEntryOutlet } from '@/components/terrain/location/TerrainEntryOutlet';
import { NewWorldMapDialog } from '@/components/world/editor/maps/NewWorldMapDialog';
import { EditorEmptyView } from '@/components/world/editor/page/EditorEmptyView';
import { EditorFrame } from '@/components/world/editor/page/EditorFrame';
import type { EditorPage } from '@/components/world/editor/page/types';
import { WorldEditorContext } from '@/components/world/editor/WorldEditorContext';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import {
    TerrainEntryHostProvider,
    useTerrainEntryHost,
} from '@/lib/hooks/terrain-location';
import {
    useHeroSelection,
    useTrailView,
    useWorldEditorPage,
    useWorldSessions,
    useWorldTrail,
    useWorldTravel,
} from '@/lib/hooks/world';

function WorldEmptyView({
    campaignId,
    campaignName,
    onCreate,
    openMap,
}: {
    campaignId: string;
    campaignName: string;
    onCreate: () => void;
    openMap: (mapId: string) => void;
}) {
    const host = useTerrainEntryHost();

    const t = useTranslations('world');

    const name = t('newMap.title');

    const start = (kind: 'paint' | 'generate') =>
        host.start(
            {
                campaignId,
                nested: false,
                mode: 'world',
                name,
                defaultName: name,
                onClosed: (id) => {
                    if (id) openMap(id);
                },
            },
            kind
        );

    return (
        <EditorEmptyView
            campaignName={campaignName}
            onCreate={onCreate}
            onPaint={() => start('paint')}
            onGenerate={() => start('generate')}
        />
    );
}

export function WorldEditorPageClient({
    campaignId,
    campaignName,
    mapId,
    initialSelectedId,
}: {
    campaignId: string;
    campaignName: string;
    mapId: string | null;
    initialSelectedId?: string;
}) {
    const isDesktop = useMediaQuery(DESKTOP_QUERY);

    const [travelPanelOpen, setTravelPanelOpen] = useState(false);

    const editor = useWorldEditorPage({ campaignId, mapId, initialSelectedId });

    const { maps, detail, roster } = editor.data;

    const trail = useTrailView(
        useWorldTrail(campaignId, mapId).data,
        detail.data ? detail.data.map.width / detail.data.map.height : 1
    );

    const page: EditorPage = {
        campaignId,
        campaignName,
        mapId,
        isDesktop,
        editor,
        trail,
        heroSelection: useHeroSelection(roster.heroes),
        sessions: useWorldSessions(campaignId),
        travel: useWorldTravel(campaignId).travel,
        travelPanel: { open: travelPanelOpen, set: setTravelPanelOpen },
    };

    return (
        <WorldEditorContext.Provider value={editor.ctx}>
            <TerrainEntryHostProvider>
                <HudPage width="wide" className="world-game-page">
                    <OnboardingHint id="dm.world" />
                    <QueryState
                        query={maps}
                        empty={
                            <WorldEmptyView
                                campaignId={campaignId}
                                campaignName={campaignName}
                                onCreate={() => editor.dialogs.create.set(true)}
                                openMap={editor.ctx.openMap}
                            />
                        }
                    >
                        {() =>
                            mapId ? (
                                <QueryState query={detail}>
                                    {(d) => <EditorFrame page={page} d={d} />}
                                </QueryState>
                            ) : (
                                <WorldEmptyView
                                    campaignId={campaignId}
                                    campaignName={campaignName}
                                    onCreate={() =>
                                        editor.dialogs.create.set(true)
                                    }
                                    openMap={editor.ctx.openMap}
                                />
                            )
                        }
                    </QueryState>
                    <NewWorldMapDialog
                        open={editor.dialogs.create.open}
                        onOpenChange={editor.dialogs.create.set}
                    />
                </HudPage>
                <TerrainEntryOutlet />
            </TerrainEntryHostProvider>
        </WorldEditorContext.Provider>
    );
}
