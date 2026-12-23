'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
    BookOpen,
    ChevronsUpDown,
    History,
    Maximize2,
    Minimize2,
    Moon,
    Sun,
} from 'lucide-react';

import type { ActionsMenuItem } from '@/components/common/entity/ActionsMenu';
import { LoadingState, QueryState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { ScenarioBar, ScenarioBook } from '@/components/scenario';
import { ReaderSettings } from '@/components/scenario/book/ReaderSettings';
import { DeskKeysDialog } from '@/components/scenario/desk/DeskKeysDialog';
import { ScenarioDesk } from '@/components/scenario/desk/ScenarioDesk';
import { SceneBanner } from '@/components/scenario/desk/SceneBanner';
import { SceneChapters } from '@/components/scenario/desk/SceneChapters';
import { SectionNav } from '@/components/scenario/desk/SectionNav';
import { VersionsDialog } from '@/components/scenario/editor/dialogs/VersionsDialog';
import {
    ScenarioPageActions,
    useCompactActionItems,
} from '@/components/scenario/page/ScenarioPageActions';
import { ScenarioPageContent } from '@/components/scenario/page/ScenarioPageContent';
import { ScenePlayedToggle } from '@/components/scenario/page/ScenePlayedToggle';
import {
    hasShowDock,
    ScenarioShowDock,
} from '@/components/scenario/play/ScenarioShowDock';
import { Presence } from '@/components/ui/presence';
import { useMediaQuery } from '@/lib/hooks/common';
import {
    useActiveSection,
    useDeskKeys,
    useDeskLayout,
    useGenerateScenarioSummary,
    useReaderPrefs,
    useScenarioEditSession,
    useScenarioPage,
    useScenarioPageAi,
    useScenarioPages,
    useScenarioPlay,
    useSceneNeighbours,
    useSectionCollapse,
    useSectionProgress,
} from '@/lib/hooks/scenario';
import { useAppDark } from '@/lib/hooks/theme';
import { sceneCover } from '@/lib/utils/scenario/cover';
import { sceneOrderOf } from '@/lib/utils/scenario/numbering';
import { playedLookup } from '@/lib/utils/scenario/reveal';
import {
    currentSectionId,
    scrollToSection,
} from '@/lib/utils/scenario/section-scroll';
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

    const activeSection = useActiveSection(sectionIds);

    const [theme, setTheme] = useState<'light' | 'dark' | null>(null);

    const [versionsOpen, setVersionsOpen] = useState(false);

    const [focus, setFocus] = useState(false);

    const [scenesOpen, setScenesOpen] = useState(false);

    const [contextOpen, setContextOpen] = useState(false);

    const [keysOpen, setKeysOpen] = useState(false);

    const [barSlot, setBarSlot] = useState<HTMLElement | null>(null);

    const compact = useMediaQuery('(max-width: 640px)');

    const router = useRouter();

    const layout = useDeskLayout();

    const playEnabled = page.kind === 'scene' && !edit.base;

    const play = useScenarioPlay(campaignId, page.content, playEnabled);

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

    const activeIndex = Math.max(sectionIds.indexOf(activeSection ?? ''), 0);

    const jumpTo = (id: string) => {
        collapse.expand(id);
        scrollToSection(id);
    };

    const goSection = (delta: number) => {
        const id =
            sectionIds[
                Math.max(sectionIds.indexOf(currentSectionId(sectionIds) ?? ''), 0) +
                    delta
            ];

        if (id) jumpTo(id);
    };

    const showContext =
        playEnabled && !ai.isOpen && hasShowDock(page.content, play);

    const toggleFocus = () => {
        setScenesOpen(false);
        setContextOpen(false);
        setFocus((f) => !f);
    };

    const scenesSheetOpen = scenesOpen && !focus && layout.scenesInDrawer;

    const contextSheetOpen = contextOpen && !focus && layout.contextInDrawer;

    useDeskKeys({
        nextSection: edit.base ? undefined : () => goSection(1),
        prevSection: edit.base ? undefined : () => goSection(-1),
        nextScene: () => goScene(neighbours.next),
        prevScene: () => goScene(neighbours.prev),
        scenes:
            !focus && layout.scenesInDrawer ? () => setScenesOpen((o) => !o) : undefined,
        panel:
            !focus && layout.contextInDrawer && showContext
                ? () => setContextOpen((o) => !o)
                : undefined,
        focus: toggleFocus,
        edit: edit.base
            ? () => void edit.flush().then((ok) => ok && edit.stop())
            : () => edit.start(page),
        help: () => setKeysOpen(true),
    });

    const pageActionProps = {
        campaignId,
        page,
        flags: { aiEnabled, editing: !!edit.base },
        on: { edit: () => edit.start(page), openAi: ai.openPanel },
    };

    const compactItems = useCompactActionItems(pageActionProps);

    const menu: ActionsMenuItem[] = [
        ...(compact ? compactItems : []),
        ...(edit.base
            ? []
            : [
                  {
                      label: t('versions'),
                      icon: History,
                      onSelect: () => setVersionsOpen(true),
                      separatorBefore: compact && compactItems.length > 0,
                  },
              ]),
        {
            label: collapse.showPlayed
                ? t('collapsePlayed')
                : t('expandPlayed'),
            icon: ChevronsUpDown,
            onSelect: () => collapse.setShowPlayed(!collapse.showPlayed),
        },
        {
            label: t('toIndex'),
            icon: BookOpen,
            href: `/campaigns/${campaignId}/dm/scenario`,
            separatorBefore: true,
        },
    ];

    const tools = (
        <>
            {!edit.base && (
                <ReaderSettings dark={dark} onThemeChange={setTheme} />
            )}
            <HudButton
                type="button"
                className="toggle"
                aria-label={dark ? t('lightTheme') : t('darkTheme')}
                onClick={() => setTheme(dark ? 'light' : 'dark')}
            >
                {dark ? (
                    <Sun className="size-4" aria-hidden />
                ) : (
                    <Moon className="size-4" aria-hidden />
                )}
            </HudButton>
            <HudButton
                type="button"
                className="toggle"
                aria-label={td('focus.on')}
                aria-pressed={focus}
                onClick={toggleFocus}
            >
                {focus ? (
                    <Minimize2 className="size-4" aria-hidden />
                ) : (
                    <Maximize2 className="size-4" aria-hidden />
                )}
            </HudButton>
        </>
    );

    return (
        <ScenarioBook
            hideNotes={!reader.notes && !edit.base}
            editing={!!edit.base}
            theme={theme}
            withAi={ai.isOpen}
        >
            <ScenarioBar
                crumbs={{
                    campaignId,
                    title: page.title,
                    onScenes:
                        !focus && layout.scenesInDrawer
                        ? () => setScenesOpen(true)
                        : undefined,
                }}
                panel={
                    !focus && layout.contextInDrawer && showContext
                        ? { onOpen: () => setContextOpen(true) }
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
                            <span ref={setBarSlot} className="sb-bar-slot" />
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
                        open: scenesSheetOpen,
                        onOpenChange: setScenesOpen,
                    },
                    context: {
                        open: contextSheetOpen,
                        onOpenChange: setContextOpen,
                    },
                }}
                zones={{
                    scenes: (
                        <SceneChapters
                            campaignId={campaignId}
                            current={page}
                            mode={edit.base ? 'edit' : 'read'}
                            played={played}
                            onPick={(id) => {
                                collapse.expand(id);
                                setScenesOpen(false);
                            }}
                        />
                    ),
                    context: showContext ? (
                        <ScenarioShowDock
                            campaignId={campaignId}
                            pageId={page.id}
                            content={page.content}
                            play={play}
                            placement="rail"
                        />
                    ) : undefined,
                }}
            >
                <SceneBanner
                    campaignId={campaignId}
                    cover={sceneCover(page.content)}
                    badge={
                        sceneOrder
                            ? td('badge.chapter', {
                                  scene: sceneOrder,
                                  section: activeIndex + 1,
                              })
                            : ''
                    }
                    title={page.title}
                    heading={!edit.base}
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
                        barSlot={barSlot}
                        onDraftReady={edit.onDraftReady}
                    />
                ) : (
                    <ScenarioPageContent
                        campaignId={campaignId}
                        page={page}
                        play={playEnabled ? play : undefined}
                        reading={{ progress, played, collapse }}
                        sceneOrder={sceneOrder}
                    />
                )}
            </ScenarioDesk>
            <DeskKeysDialog open={keysOpen} onOpenChange={setKeysOpen} />
            <Presence show={ai.isOpen}>
                {(o) => (
                    <ScenarioAiPanel
                        open={o}
                        campaignId={campaignId}
                        mode={ai.mode}
                        page={page}
                        focus={{ value: ai.focus, onClear: ai.clearFocus }}
                        proposals={{
                            data: ai.proposals,
                            showPending: ai.pendingShown,
                        }}
                        onClose={ai.close}
                    />
                )}
            </Presence>
            <Presence show={versionsOpen && !edit.base}>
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
        </ScenarioBook>
    );
}
