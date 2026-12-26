'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';

import { QueryState } from '@/components/common/states';
import { ScenarioBook } from '@/components/scenario';
import { ScenarioDesk } from '@/components/scenario/desk/ScenarioDesk';
import { SceneChapters } from '@/components/scenario/desk/SceneChapters';
import { SceneContextPanel } from '@/components/scenario/desk/SceneContextPanel';
import { SceneLive } from '@/components/scenario/desk/SceneLive';
import { type BookTheme, PageBanner } from '@/components/scenario/page/PageBanner';
import { PageBar } from '@/components/scenario/page/PageBar';
import { PageOverlays } from '@/components/scenario/page/PageOverlays';
import { PageStory } from '@/components/scenario/page/PageStory';
import { useSceneKeys } from '@/components/scenario/page/useSceneKeys';
import { useSceneReading } from '@/components/scenario/page/useSceneReading';
import {
    useDeskLayout,
    useDeskZones,
    useEditorSlots,
    useReaderPrefs,
    useScenarioEditSession,
    useScenarioPage,
    useScenarioPageAi,
    useScenarioPlay,
} from '@/lib/hooks/scenario';
import { playedLookup } from '@/lib/utils/scenario/reveal';
import type { ScenarioPage } from '@/types/campaign/scenario';

type PlayedPages = { id: string; played: string[] }[];

export function ScenarioPageClient({
    campaignId,
    pageId,
    playedPages,
    aiEnabled,
    startEditing = false,
}: {
    campaignId: string;
    pageId: string;
    playedPages: PlayedPages;
    aiEnabled: boolean;
    startEditing?: boolean;
}) {
    const query = useScenarioPage(campaignId, pageId);

    return (
        <QueryState query={query}>
            {(page) => (
                <ScenarioPageBody
                    campaignId={campaignId}
                    page={page}
                    playedPages={playedPages}
                    aiEnabled={aiEnabled}
                    startEditing={startEditing}
                />
            )}
        </QueryState>
    );
}

function ScenarioPageBody({
    campaignId,
    page,
    playedPages,
    aiEnabled,
    startEditing,
}: {
    campaignId: string;
    page: ScenarioPage;
    playedPages: PlayedPages;
    aiEnabled: boolean;
    startEditing: boolean;
}) {
    const edit = useScenarioEditSession();

    const { start: startEdit } = edit;

    const openOnArrival = useEffectEvent(() => {
        if (startEditing) startEdit(page);
    });

    useEffect(() => {
        openOnArrival();
    }, []);

    const reader = useReaderPrefs();

    const editing = !!edit.base;

    const reading = useSceneReading(campaignId, page, editing);

    const [draftIndex, setDraftIndex] = useState(0);

    const [theme, setTheme] = useState<BookTheme>(null);

    const [versionsOpen, setVersionsOpen] = useState(false);

    const { slots, attach } = useEditorSlots();

    const { bar, sections, inspector, banner } = attach;

    const layout = useDeskLayout();

    const isScene = page.kind === 'scene';

    const playEnabled = isScene && !editing;

    // stays on while editing: show keys and sync must survive the editor
    const play = useScenarioPlay(
        campaignId,
        page.content,
        isScene,
        reading.collapse.expand
    );

    const ai = useScenarioPageAi(campaignId, page, {
        enabled: aiEnabled,
        playing: playEnabled,
        edit,
    });

    const played = useMemo(() => playedLookup(playedPages), [playedPages]);

    const zones = useDeskZones(layout, {
        hasContext: playEnabled || editing,
        editing,
        ai: { close: ai.close, openPanel: ai.openPanel },
    });

    const keys = useSceneKeys({
        campaignId,
        page,
        edit,
        reading,
        zones,
        playing: playEnabled,
    });

    const pickSection = (id: string) => {
        reading.collapse.expand(id);
        zones.scenes.setOpen(false);
    };

    const body = (
        <>
            <PageBar
                campaignId={campaignId}
                page={page}
                editor={{ session: edit, slot: bar }}
                reading={reading}
                zones={zones}
                ai={{
                    enabled: aiEnabled,
                    pendingCount: ai.proposals.pendingCount,
                }}
                on={{
                    versions: () => setVersionsOpen(true),
                    sheet: playEnabled ? zones.right.open : undefined,
                }}
            />
            <ScenarioDesk
                focus={zones.focus}
                layout={layout}
                sheets={{
                    scenes: {
                        open: zones.scenes.open,
                        onOpenChange: zones.scenes.setOpen,
                    },
                    context: zones.context.sheet,
                }}
                zones={{
                    scenes: (
                        <SceneChapters
                            campaignId={campaignId}
                            current={page}
                            mode={editing ? 'edit' : 'read'}
                            sections={{
                                active: reading.activeSection,
                                slot: sections,
                            }}
                            played={played}
                            onPick={pickSection}
                        />
                    ),
                    context: !zones.context.mounted ? undefined : editing ? (
                        <div ref={inspector} className="sd-inspector-slot" />
                    ) : (
                        <SceneContextPanel
                            campaignId={campaignId}
                            page={page}
                            play={play}
                            section={reading.section}
                            layout={layout.contextInDrawer ? 'sheet' : 'rail'}
                        />
                    ),
                }}
            >
                <PageBanner
                    campaignId={campaignId}
                    page={page}
                    position={{
                        sceneOrder: reading.sceneOrder,
                        section: editing ? draftIndex : reading.activeIndex,
                    }}
                    theme={{ value: theme, onChange: setTheme }}
                    focus={{ on: zones.focus, toggle: zones.toggleFocus }}
                    playing={playEnabled}
                    editSlot={editing ? banner : undefined}
                />
                <PageStory
                    campaignId={campaignId}
                    page={page}
                    edit={edit}
                    reading={reading}
                    play={playEnabled ? play : undefined}
                    played={played}
                    editor={{
                        slots,
                        onPickSection: pickSection,
                        onActiveIndex: setDraftIndex,
                    }}
                />
            </ScenarioDesk>
            <PageOverlays
                campaignId={campaignId}
                page={page}
                ai={ai}
                sheet={{
                    open: playEnabled ? zones.right.sheet : null,
                    onClose: zones.right.close,
                }}
                keys={keys}
                versions={{ open: versionsOpen, onOpenChange: setVersionsOpen }}
            />
        </>
    );

    return (
        <ScenarioBook
            hideNotes={!reader.notes && !editing}
            editing={editing}
            theme={theme}
        >
            {isScene ? (
                <SceneLive
                    campaignId={campaignId}
                    play={play}
                    playing={isScene}
                    library={!editing && zones.context.shown}
                >
                    {body}
                </SceneLive>
            ) : (
                body
            )}
        </ScenarioBook>
    );
}
