'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQueries } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';
import { getDeck } from '@/lib/api/decks';
import { useBattleBriefs } from '@/lib/hooks/battles';
import { useNotify } from '@/lib/hooks/common';
import {
    type ShowControl,
    showKeys,
    useBattleLaunch,
    usePusherShowSync,
    useShowControl,
    useShowState,
} from '@/lib/hooks/show';
import { errorMessage } from '@/lib/utils/common/error-message';
import {
    boundDeckIds,
    currentSlideRow,
    hasBattleBindings,
    nextSlideRow,
    type PlayLookup,
    rowSlideState,
    sectionTrackToPlay,
} from '@/lib/utils/scenario/play';
import { scrollToRow } from '@/lib/utils/scenario/sections/section-scroll';
import type {
    ScenarioContent,
    ScenarioMarkerRef,
    ScenarioRow,
    ScenarioSection,
} from '@/types/campaign/scenario';
import type { Slide } from '@/types/media/show';

export interface ScenarioPlay {
    lookup: PlayLookup;
    // false until the show state has arrived once
    loaded: boolean;
    showSlide(row: ScenarioRow): void;
    playSectionTrack(section: ScenarioSection): void;
    currentRow: ScenarioRow | null;
    nextRow: ScenarioRow | null;
    // expands the row's section, then scrolls to it
    locateRow(rowId: string): void;
    showMarker(ref: ScenarioMarkerRef): void;
    runBattle(row: ScenarioRow): void;
    pending: boolean;
    control: ShowControl;
    // why `lookup.battles` is still null
    briefs: { loading: boolean; failed: boolean; retry(): void };
}

export function useScenarioPlay(
    campaignId: string,
    content: ScenarioContent,
    enabled = true,
    revealSection?: (sectionId: string) => void
): ScenarioPlay {
    const notify = useNotify();

    const t = useTranslations('scenario.play');

    usePusherShowSync(campaignId, enabled);

    const { show, loaded } = useShowState(campaignId, enabled);

    const control = useShowControl(campaignId, notify);

    const briefsQuery = useBattleBriefs(campaignId, {
        enabled: enabled && hasBattleBindings(content),
    });

    const { data: briefs } = briefsQuery;

    const deckIds = boundDeckIds(content);

    const deckQueries = useQueries({
        queries: deckIds.map((deckId) => ({
            queryKey: showKeys.deck(campaignId, deckId),
            queryFn: () => getDeck(campaignId, deckId),
            enabled,
            staleTime: 30_000,
            retry: (count: number, error: unknown) =>
                !(error instanceof ApiError && error.status === 404) &&
                count < 2,
        })),
    });

    const decks = new Map<string, Slide[] | null>();

    deckQueries.forEach((q, i) => {
        if (q.data) decks.set(deckIds[i], q.data.slides);
        else if (q.error) decks.set(deckIds[i], null);
    });

    const battles = useMemo(
        () => (briefs ? new Map(briefs.map((b) => [b.id, b])) : null),
        [briefs]
    );

    const lookup: PlayLookup = { decks, battles, show };

    const battleRun = useBattleLaunch({
        campaignId,
        control,
        lookup,
        onError: (error) =>
            void notify(errorMessage(error, t('battleFailed'))),
    });

    return {
        lookup,
        loaded,
        // open on the current slide also clears the placeholder
        showSlide: (row) => {
            const state = rowSlideState(row, lookup);

            if (
                !row.slide ||
                state.kind !== 'ready' ||
                state.active
            )
                return;

            const section = content.sections.find((s) =>
                s.rows.some((r) => r.id === row.id)
            );

            const trackId = section && sectionTrackToPlay(section, row, lookup);

            void control
                .send({
                    action: 'open',
                    deckId: row.slide.deckId,
                    slideId: row.slide.slideId,
                })
                .then((ok) => {
                    if (ok && trackId)
                        void control.send({
                            action: 'audio',
                            command: { action: 'play', trackId },
                        });
                });
        },
        playSectionTrack: ({ trackId }) => {
            if (trackId)
                void control.send({
                    action: 'audio',
                    command: { action: 'play', trackId },
                });
        },
        showMarker: ({ mapId, markerId }) => {
            void control.send({
                action: 'world',
                mapId,
                focusMarkerId: markerId,
            });
        },
        currentRow: currentSlideRow(content, lookup),
        nextRow: nextSlideRow(content, lookup),
        locateRow: (rowId) => {
            const section = content.sections.find((s) =>
                s.rows.some((r) => r.id === rowId)
            );

            if (section) revealSection?.(section.id);

            scrollToRow(rowId);
        },
        runBattle: (row) => {
            if (row.battleId) battleRun.launch(row.battleId);
        },
        pending: control.pending || battleRun.pending,
        control,
        briefs: {
            loading: briefsQuery.isLoading,
            failed: briefsQuery.isError,
            retry: () => void briefsQuery.refetch(),
        },
    };
}
