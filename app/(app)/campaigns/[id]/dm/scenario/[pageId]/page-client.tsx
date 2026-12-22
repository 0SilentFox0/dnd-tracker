'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { BookOpen, ChevronsUpDown, History, Moon, Sun } from 'lucide-react';

import type { ActionsMenuItem } from '@/components/common/entity/ActionsMenu';
import { LoadingState, QueryState } from '@/components/common/states';
import {
    ScenarioBar,
    ScenarioBook,
    type TocControl,
} from '@/components/scenario';
import { ReaderSettings } from '@/components/scenario/book/ReaderSettings';
import { SceneBanner } from '@/components/scenario/desk/SceneBanner';
import { VersionsDialog } from '@/components/scenario/editor/dialogs/VersionsDialog';
import { ScenarioPageActions } from '@/components/scenario/page/ScenarioPageActions';
import { ScenarioPageContent } from '@/components/scenario/page/ScenarioPageContent';
import { ScenarioShowDock } from '@/components/scenario/play/ScenarioShowDock';
import { useMediaQuery } from '@/lib/hooks/common';
import {
    useActiveSection,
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

    const [tocOpen, setTocOpen] = useState(false);

    const playEnabled = page.kind === 'scene' && !edit.base;

    const play = useScenarioPlay(campaignId, page.content, playEnabled);

    const ai = useScenarioPageAi(campaignId, page, {
        enabled: aiEnabled,
        playing: playEnabled,
        edit,
    });

    const wide = useMediaQuery('(min-width: 1200px)');

    const tocInline = wide && !ai.isOpen;

    const toc: TocControl = {
        inline: tocInline,
        drawer: { open: tocOpen, onOpenChange: setTocOpen },
    };

    const played = useMemo(() => playedLookup(playedPages), [playedPages]);

    const appDark = useAppDark();

    const dark = theme ? theme === 'dark' : appDark;

    const sceneLink = (p?: { id: string; title: string }) =>
        p
            ? {
                  href: `/campaigns/${campaignId}/dm/scenario/${p.id}`,
                  title: p.title,
              }
            : undefined;

    const menu: ActionsMenuItem[] = [
        {
            label: dark ? t('lightTheme') : t('darkTheme'),
            icon: dark ? Sun : Moon,
            onSelect: () => setTheme(dark ? 'light' : 'dark'),
        },
        ...(edit.base
            ? []
            : [
                  {
                      label: t('versions'),
                      icon: History,
                      onSelect: () => setVersionsOpen(true),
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

    return (
        <ScenarioBook
            hideNotes={!reader.notes && !edit.base}
            editing={!!edit.base}
            theme={theme}
            withAi={ai.isOpen}
        >
            <ScenarioBar
                title={page.title}
                notes={{
                    hidden: !reader.notes,
                    toggle: () => reader.setNotes(!reader.notes),
                }}
                toc={tocInline ? undefined : { onOpen: () => setTocOpen(true) }}
                nav={
                    page.kind === 'scene' && !edit.base
                        ? {
                              prev: sceneLink(neighbours.prev),
                              next: sceneLink(neighbours.next),
                          }
                        : undefined
                }
                actions={
                    <>
                    <ReaderSettings
                        dark={dark}
                        onThemeChange={setTheme}
                    />
                    <ScenarioPageActions
                        campaignId={campaignId}
                        page={page}
                        flags={{ aiEnabled, editing: !!edit.base }}
                        summary={summary}
                        proposals={{ pendingCount: ai.proposals.pendingCount }}
                        on={{
                            edit: () => edit.start(page),
                            openAi: ai.openPanel,
                        }}
                    />
                    </>
                }
                menu={menu}
            />
            <SceneBanner
                campaignId={campaignId}
                cover={sceneCover(page.content)}
                badge={
                    sceneOrder
                        ? td('badge.chapter', { scene: sceneOrder, section: Math.max(sectionIds.indexOf(activeSection ?? ''), 0) + 1 })
                        : ''
                }
                title={page.title}
                heading={!edit.base}
            />
            {edit.base && page.content.sections.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    {t('emptyEditorHint')}
                </p>
            )}
            {edit.base ? (
                <ScenarioEditor
                    key={edit.base.version}
                    campaignId={campaignId}
                    page={edit.base}
                    onExit={edit.stop}
                    onDraftReady={edit.onDraftReady}
                    toc={toc}
                />
            ) : (
                <ScenarioPageContent
                    campaignId={campaignId}
                    page={page}
                    play={playEnabled ? play : undefined}
                    reading={{ progress, played, collapse }}
                    toc={toc}
                    sceneOrder={sceneOrder}
                />
            )}
            {playEnabled && (
                <ScenarioShowDock
                    campaignId={campaignId}
                    pageId={page.id}
                    content={page.content}
                    play={play}
                />
            )}
            {ai.isOpen && (
                <ScenarioAiPanel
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
            {versionsOpen && !edit.base && (
                <VersionsDialog
                    campaignId={campaignId}
                    pageId={page.id}
                    open
                    onOpenChange={setVersionsOpen}
                    onRestored={() => {}}
                />
            )}
        </ScenarioBook>
    );
}
