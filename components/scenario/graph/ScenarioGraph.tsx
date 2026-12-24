'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Network } from 'lucide-react';

import { GraphInspector } from './GraphInspector';
import { GraphListPanel } from './GraphListPanel';
import { GraphNotices, NoPages } from './GraphNotices';
import { GraphToolbar } from './GraphToolbar';
import { ScenarioGraphView } from './ScenarioGraphView';

import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { ScenarioSummaryPanel } from '@/components/scenario/page/ScenarioSummaryPanel';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { DESKTOP_QUERY, useEscape, useMediaQuery } from '@/lib/hooks/common';
import { useScenarioGraph } from '@/lib/hooks/scenario';
import { graphNodeHref } from '@/lib/utils/scenario/graph/href';
import { defaultFilters } from '@/lib/utils/scenario/graph/model';
import type { GraphNode } from '@/lib/utils/scenario/graph/types';

type GraphView = ReturnType<typeof useScenarioGraph>;

type OpenNode = (node: GraphNode) => void;

function SelectedNode({
    campaignId,
    view: { state, set, selection },
    onOpen,
    onClose,
}: {
    campaignId: string;
    view: GraphView;
    onOpen: OpenNode;
    onClose: () => void;
}) {
    const t = useTranslations('scenario.summary');

    const { detail } = selection;

    if (!detail) return null;

    return (
        <GraphInspector
            detail={detail}
            canOpen={!!graphNodeHref(campaignId, detail.node)}
            focusMode={state.isEgo}
            actions={{
                onOpen: () => onOpen(detail.node),
                onSelect: set.focus,
                onClose,
                onToggleFocus: () => set.ego(!state.isEgo),
            }}
        >
            {detail.node.kind === 'scene' ? (
                <div className="border-t pt-3">
                    <p className="mb-2 text-sm font-medium">{t('title')}</p>
                    <ScenarioSummaryPanel
                        campaignId={campaignId}
                        pageId={detail.node.refId}
                    />
                </div>
            ) : null}
        </GraphInspector>
    );
}

function GraphCanvas({
    view: { state, set, selection },
    onOpen,
    onClear,
}: {
    view: GraphView;
    onOpen: OpenNode;
    onClear: () => void;
}) {
    const t = useTranslations('scenarioGraph.empty');

    const { graph, matches } = state;

    const matched = useMemo(() => new Set(matches), [matches]);

    if (!graph || graph.nodes.length === 0)
        return (
            <EmptyState
                icon={Network}
                title={t('filtered')}
                description={t('filteredHint')}
                action={
                    <Button onClick={() => set.filters(defaultFilters())}>
                        {t('resetFilters')}
                    </Button>
                }
            />
        );

    return (
        <ScenarioGraphView
            graph={graph}
            view={{
                selection,
                selectedId: state.selectedId,
                focus: state.focus,
                showSequence: state.showSequence,
                matched,
            }}
            actions={{ onSelect: set.selected, onClear, onOpen }}
        />
    );
}

export function ScenarioGraph({ campaignId }: { campaignId: string }) {
    const t = useTranslations('scenarioGraph');

    const router = useRouter();

    const isDesktop = useMediaQuery(DESKTOP_QUERY, true);

    const view = useScenarioGraph(campaignId);

    const { state, set, selection } = view;

    const select = set.selected;

    const pickNode = set.pick;

    const [listPref, setListPref] = useState<boolean | null>(null);

    const listOpen = listPref ?? isDesktop;

    const pick = useCallback(
        (id: string) => {
            pickNode(id);

            if (!isDesktop) setListPref(false);
        },
        [pickNode, isDesktop]
    );

    const clear = useCallback(() => select(null), [select]);

    const open = useCallback(
        (node: GraphNode) => {
            const href = graphNodeHref(campaignId, node);

            if (href) router.push(href);
        },
        [campaignId, router]
    );

    const hasSelection = !!state.selectedId;

    const { isEgo } = state;

    const exitEgo = set.ego;

    useEscape(
        hasSelection || isEgo,
        () => {
            if (isEgo) exitEgo(false);
            else select(null);
        },
        { observe: true }
    );

    if (state.isLoading) return <LoadingState />;

    if (state.isError) return <ErrorState error={null} onRetry={set.retry} />;

    if (state.isEmpty) return <NoPages campaignId={campaignId} />;

    const { counts } = state;

    const inspector = selection.detail ? (
        <SelectedNode
            campaignId={campaignId}
            view={view}
            onOpen={open}
            onClose={clear}
        />
    ) : null;

    const listPanel = (
        <GraphListPanel
            groups={state.list}
            selectedId={state.selectedId}
            query={state.query}
            onQuery={set.query}
            onPick={pick}
        />
    );

    return (
        <div className="flex h-[calc(100dvh-13rem)] min-h-[480px] flex-col gap-3">
            <GraphToolbar
                data={{
                    filters: state.filters,
                    showSequence: state.showSequence,
                    timeline: state.layoutMode === 'timeline',
                    listOpen,
                    counts: counts?.byType ?? {},
                    query: state.query,
                    matches: {
                        current:
                            state.matches.length === 0
                                ? 0
                                : (state.matchIndex % state.matches.length) + 1,
                        total: state.matches.length,
                    },
                }}
                actions={{
                    onFilters: set.filters,
                    onShowSequence: set.sequence,
                    onTimeline: (on) => set.layout(on ? 'timeline' : 'free'),
                    onToggleList: () => setListPref(!listOpen),
                    onQuery: set.query,
                    onNextMatch: set.nextMatch,
                }}
            />
            <GraphNotices
                campaignId={campaignId}
                limits={state}
                noEntities={!!counts && counts.entities === 0}
                onShowAll={() =>
                    set.filters({ showAll: true, showLeaves: true })
                }
            />
            <div className="flex min-h-0 flex-1 gap-3">
                {listOpen && isDesktop ? (
                    <aside
                        aria-label={t('list.title')}
                        className="w-64 shrink-0 rounded-lg border bg-card/90 p-2"
                    >
                        {listPanel}
                    </aside>
                ) : null}
                <div className="relative min-w-0 flex-1">
                    <GraphCanvas view={view} onOpen={open} onClear={clear} />
                    {inspector && isDesktop ? (
                        <aside
                            aria-label={t('inspector.title')}
                            className="absolute inset-y-2 right-2 w-72 overflow-y-auto rounded-lg border bg-card/95 p-3 shadow-lg backdrop-blur-sm"
                        >
                            {inspector}
                        </aside>
                    ) : null}
                </div>
            </div>
            {listOpen && !isDesktop ? (
                <ResponsiveDialog
                    open
                    onOpenChange={(o) => !o && setListPref(false)}
                    title={t('list.title')}
                >
                    <div className="h-[60dvh]">{listPanel}</div>
                </ResponsiveDialog>
            ) : null}
            {inspector && !isDesktop ? (
                <ResponsiveDialog
                    open
                    onOpenChange={(o) => !o && clear()}
                    title={t('inspector.title')}
                >
                    {inspector}
                </ResponsiveDialog>
            ) : null}
        </div>
    );
}
