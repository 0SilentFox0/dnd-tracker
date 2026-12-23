'use client';

import {
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useState,
} from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { LoadingState, QueryState } from '@/components/common/states';
import { ScenarioBar, ScenarioBook } from '@/components/scenario';
import { BannerTools } from '@/components/scenario/desk/BannerTools';
import { DeskKeysDialog } from '@/components/scenario/desk/DeskKeysDialog';
import { DeskSheets } from '@/components/scenario/desk/DeskSheets';
import { ScenarioDesk } from '@/components/scenario/desk/ScenarioDesk';
import { SceneBanner } from '@/components/scenario/desk/SceneBanner';
import { SceneChapters } from '@/components/scenario/desk/SceneChapters';
import { SceneContextPanel } from '@/components/scenario/desk/SceneContextPanel';
import { SceneLive } from '@/components/scenario/desk/SceneLive';
import { SectionNav } from '@/components/scenario/desk/SectionNav';
import { VersionsDialog } from '@/components/scenario/editor/dialogs/VersionsDialog';
import {
    ScenarioPageActions,
    useCompactActionItems,
} from '@/components/scenario/page/ScenarioPageActions';
import { ScenarioPageContent } from '@/components/scenario/page/ScenarioPageContent';
import { ScenePlayedToggle } from '@/components/scenario/page/ScenePlayedToggle';
import { useSceneMenu } from '@/components/scenario/page/useSceneMenu';
import { Presence } from '@/components/ui/presence';
import { useMediaQuery } from '@/lib/hooks/common';
import {
    useActiveSection,
    useDeskKeys,
    useDeskLayout,
    useDeskZones,
    useEditorSlots,
    useGenerateScenarioSummary,
    useReaderPrefs,
    useScenarioEditSession,
    useScenarioPage,
    useScenarioPageAi,
    useScenarioPages,
    useScenarioPlay,
    useSceneNeighbours,
    useSectionCollapse,
    useSectionNavigation,
    useSectionProgress,
} from '@/lib/hooks/scenario';
import { useAppDark } from '@/lib/hooks/theme';
import { sceneCover } from '@/lib/utils/scenario/cover';
import { sceneOrderOf } from '@/lib/utils/scenario/numbering';
import { playedLookup } from '@/lib/utils/scenario/reveal';
import type { ScenarioPage } from '@/types/scenario';

const ScenarioAiPanel = dynamic(
    () =>
        import('@/components/scenario/page/ScenarioAiPanel').then(
            (m) => m.ScenarioAiPanel
        ),
    { ssr: false }
);

const ScenarioEditor = dynamic(() => import('@/components/scenario/editor'), {
    ssr: false,
    loading: () => <LoadingState />,
});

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
    const t = useTranslations('scenario.pageBody');

    const td = useTranslations('scenarioDesk');

    const progress = useSectionProgress(campaignId, page.id);

    const summary = useGenerateScenarioSummary(campaignId);

    const collapse = useSectionCollapse();

    const neighbours = useSceneNeighbours(campaignId, page.id);

    const edit = useScenarioEditSession();

    const { start: startEdit } = edit;

    const openOnArrival = useEffectEvent(() => {
        if (startEditing) startEdit(page);
    });

    useEffect(() => {
        openOnArrival();
    }, []);

    const reader = useReaderPrefs();

    const pages = useScenarioPages(campaignId);

    const sceneOrder = pages.data ? sceneOrderOf(pages.data, page.id) : null;

    const sectionIds = useMemo(
        () => page.content.sections.map((s) => s.id),
        [page.content.sections]
    );

    // while editing, the spy is the editor's: it follows the draft sections
    const activeSection = useActiveSection(edit.base ? [] : sectionIds);

    const [draftIndex, setDraftIndex] = useState(0);

    const [theme, setTheme] = useState<'light' | 'dark' | null>(null);

    const [versionsOpen, setVersionsOpen] = useState(false);

    // the sheets portal into the book so they inherit its themed tokens
    const [book, setBook] = useState<HTMLElement | null>(null);

    const bookRef = useCallback(
        (el: HTMLElement | null) =>
            setBook(el?.closest<HTMLElement>('.scenario-book') ?? null),
        []
    );

    const [keysOpen, setKeysOpen] = useState(false);

    const { slots, attach } = useEditorSlots();

    const {
        bar: attachBar,
        sections: attachSections,
        inspector: attachInspector,
        banner: attachBanner,
    } = attach;

    const compact = useMediaQuery('(max-width: 640px)');

    const router = useRouter();

    const layout = useDeskLayout();

    const isScene = page.kind === 'scene';

    const playEnabled = isScene && !edit.base;

    // stays on while editing: show keys and sync must survive the editor
    const play = useScenarioPlay(
        campaignId,
        page.content,
        isScene,
        collapse.expand
    );

    const ai = useScenarioPageAi(campaignId, page, {
        enabled: aiEnabled,
        playing: playEnabled,
        edit,
    });

    const played = useMemo(() => playedLookup(playedPages), [playedPages]);

    const appDark = useAppDark();

    const dark = theme ? theme === 'dark' : appDark;

    const goScene = (p?: { id: string }) => {
        if (p && page.kind === 'scene' && !edit.base)
            router.push(`/campaigns/${campaignId}/dm/scenario/${p.id}`);
    };

    const { activeIndex, jumpTo, goSection, section } = useSectionNavigation(
        sectionIds,
        activeSection,
        { expand: collapse.expand, sceneOrder }
    );

    const zones = useDeskZones(layout, {
        hasContext: playEnabled || !!edit.base,
        ai: { close: ai.close, openPanel: ai.openPanel },
    });

    const { focus, toggleFocus } = zones;

    useDeskKeys({
        nextSection: edit.base ? undefined : () => goSection(1),
        prevSection: edit.base ? undefined : () => goSection(-1),
        nextScene: () => goScene(neighbours.next),
        prevScene: () => goScene(neighbours.prev),
        scenes: zones.scenes.toggle,
        panel: zones.context.toggle,
        focus: toggleFocus,
        edit: edit.base ? () => void edit.finish() : () => edit.start(page),
        help: () => setKeysOpen(true),
    });

    const pageActionProps = {
        campaignId,
        page,
        flags: { aiEnabled, editing: !!edit.base },
        on: { edit: () => edit.start(page), openAi: zones.right.openAi },
    };

    const compactItems = useCompactActionItems(pageActionProps);

    const menu = useSceneMenu({
        campaignId,
        compact: compact ? compactItems : undefined,
        collapse,
        on: {
            // a restore overwrites the draft, so it has to be saved first
            versions: () =>
                void edit.flush().then((ok) => ok && setVersionsOpen(true)),
            sheet:
                page.kind === 'scene' && !edit.base
                    ? zones.right.open
                    : undefined,
            openAi: aiEnabled ? () => zones.right.openAi(false) : undefined,
        },
    });

    const tools = (
        <BannerTools
            reader={!edit.base}
            theme={{ dark, onChange: setTheme }}
            focus={{ on: focus, toggle: toggleFocus }}
        />
    );

    const body = (
        <>
            <ScenarioBar
                crumbs={{
                    campaignId,
                    title: page.title,
                    onScenes: zones.scenes.show,
                }}
                panel={
                    zones.context.show
                        ? { onOpen: zones.context.show }
                        : undefined
                }
                pager={
                    !edit.base && sectionIds.length > 1 ? (
                        <SectionNav
                            className="sd-secnav--bar"
                            order={sceneOrder}
                            index={activeIndex}
                            ids={sectionIds}
                            onGo={jumpTo}
                        />
                    ) : undefined
                }
                actions={
                    <>
                        {edit.base && (
                            <span ref={attachBar} className="sb-bar-slot" />
                        )}
                        {!compact && (
                            <ScenarioPageActions
                                {...pageActionProps}
                                summary={summary}
                                proposals={{
                                    pendingCount: ai.proposals.pendingCount,
                                }}
                            />
                        )}
                    </>
                }
                menu={menu}
            />
            <ScenarioDesk
                focus={focus}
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
                            mode={edit.base ? 'edit' : 'read'}
                            sections={{
                                active: activeSection,
                                slot: attachSections,
                            }}
                            played={played}
                            onPick={(id) => {
                                collapse.expand(id);
                                zones.scenes.setOpen(false);
                            }}
                        />
                    ),
                    context: !zones.context.mounted ? undefined : edit.base ? (
                        <div ref={attachInspector} className="sd-inspector-slot" />
                    ) : (
                        <SceneContextPanel
                            campaignId={campaignId}
                            page={page}
                            play={play}
                            section={section}
                            layout={layout.contextInDrawer ? 'sheet' : 'rail'}
                        />
                    ),
                }}
            >
                <SceneBanner
                    campaignId={campaignId}
                    cover={sceneCover(page.content)}
                    badge={
                        sceneOrder
                            ? td('badge.chapter', {
                                  scene: sceneOrder,
                                  section:
                                      (edit.base ? draftIndex : activeIndex) + 1,
                              })
                            : ''
                    }
                    title={page.title}
                    edit={edit.base ? { slot: attachBanner } : undefined}
                    tools={tools}
                    meta={
                        !edit.base && page.kind === 'scene' ? (
                            <ScenePlayedToggle
                                campaignId={campaignId}
                                page={page}
                            />
                        ) : undefined
                    }
                />
                {edit.base && page.content.sections.length === 0 && (
                    <p className="px-11 text-sm text-muted-foreground">
                        {t('emptyEditorHint')}
                    </p>
                )}
                {edit.base ? (
                    <ScenarioEditor
                        key={edit.base.version}
                        campaignId={campaignId}
                        page={edit.base}
                        onExit={edit.stop}
                        desk={{
                            slots,
                            sceneOrder,
                            onPickSection: (id) => {
                                collapse.expand(id);
                                zones.scenes.setOpen(false);
                            },
                            onActiveIndex: setDraftIndex,
                        }}
                        onDraftReady={edit.onDraftReady}
                    />
                ) : (
                    <ScenarioPageContent
                        campaignId={campaignId}
                        page={page}
                        play={playEnabled ? play : undefined}
                        reading={{ progress, played, collapse }}
                        sceneOrder={sceneOrder}
                        activeSection={activeSection}
                    />
                )}
            </ScenarioDesk>
            <span ref={bookRef} hidden />
            <DeskKeysDialog open={keysOpen} onOpenChange={setKeysOpen} />
            <DeskSheets
                campaignId={campaignId}
                pageId={page.id}
                sheets={{
                    open:
                        page.kind === 'scene' && !edit.base
                            ? zones.right.sheet
                            : null,
                    onClose: zones.right.close,
                    container: book,
                }}
            />
            <Presence show={ai.isOpen}>
                {(o) => (
                    <ScenarioAiPanel
                        sheet={{
                            open: o,
                            container: book,
                            onClose: ai.close,
                        }}
                        campaignId={campaignId}
                        mode={ai.mode}
                        page={page}
                        focus={{ value: ai.focus, onClear: ai.clearFocus }}
                        proposals={{
                            data: ai.proposals,
                            showPending: ai.pendingShown,
                        }}
                    />
                )}
            </Presence>
            <Presence show={versionsOpen}>
                {(o) => (
                    <VersionsDialog
                        campaignId={campaignId}
                        pageId={page.id}
                        open={o}
                        onOpenChange={setVersionsOpen}
                        onRestored={() => {}}
                    />
                )}
            </Presence>
        </>
    );

    return (
        <ScenarioBook
            hideNotes={!reader.notes && !edit.base}
            editing={!!edit.base}
            theme={theme}
        >
            {page.kind === 'scene' ? (
                <SceneLive
                    campaignId={campaignId}
                    play={play}
                    playing={isScene}
                    library={!edit.base && zones.context.shown}
                >
                    {body}
                </SceneLive>
            ) : (
                body
            )}
        </ScenarioBook>
    );
}
