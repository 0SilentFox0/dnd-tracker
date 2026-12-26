'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ScenarioLegend } from '../book/ScenarioLegend';
import { PageRow } from './PageRow';
import { PageSection, SectionBindings } from './PageSection';

import { HudButton } from '@/components/hud';
import { SectionNav } from '@/components/scenario/desk/SectionNav';
import {
    type ScenarioPlay,
    type SectionCollapse,
    useReaderPrefs,
    useSectionNavigation,
} from '@/lib/hooks/scenario';
import { sectionNumber } from '@/lib/utils/scenario/numbering';
import { type PlayedLookup, sectionDone } from '@/lib/utils/scenario/reveal';
import { tourAnchors } from '@/lib/utils/scenario/tour-anchors';
import type { ScenarioPage, ScenarioSection } from '@/types/campaign/scenario';

type Progress = {
    onPlayed: (sectionId: string, played: boolean) => void;
    onRevealed: (sectionId: string, revealed: boolean) => void;
    pending: boolean;
    played?: PlayedLookup;
};

function PlayedButton({
    section: s,
    isHero,
    state: { done, byPlay },
    progress,
}: {
    section: ScenarioSection;
    isHero: boolean;
    state: ReturnType<typeof sectionDone>;
    progress: Progress;
}) {
    const t = useTranslations('scenario.page');

    const heroLabel = byPlay
        ? t('revealedAfterSection')
        : done
          ? t('revealed')
          : t('reveal');

    const sceneLabel = done ? t('playedDone') : t('played');

    return (
        <HudButton
            type="button"
            className="toggle played"
            aria-pressed={done}
            title={isHero ? t('revealHint') : t('playedHint')}
            disabled={progress.pending}
            onClick={() =>
                isHero
                    ? progress.onRevealed(s.id, !s.revealedAt)
                    : progress.onPlayed(s.id, !done)
            }
        >
            {isHero ? heroLabel : sceneLabel}
        </HudButton>
    );
}

export function ScenarioPageView({
    page,
    campaignId,
    progress,
    play,
    collapse,
    sceneOrder = null,
    activeSection,
}: {
    page: ScenarioPage;
    campaignId: string;
    progress?: Progress;
    play?: ScenarioPlay;
    collapse?: SectionCollapse;
    sceneOrder?: number | null;
    activeSection?: string | null;
}) {
    const isHero = page.kind === 'hero';

    const [closedNotes, setClosedNotes] = useState<ReadonlySet<string>>(
        new Set()
    );

    const reader = useReaderPrefs();

    const toggleNotes = (rowId: string) =>
        setClosedNotes((prev) => {
            const next = new Set(prev);

            if (!next.delete(rowId)) next.add(rowId);

            return next;
        });

    const { sections, legend } = page.content;

    const ids = sections.map((s) => s.id);

    const { activeIndex, jumpTo } = useSectionNavigation(
        ids,
        activeSection ?? null,
        { expand: (id) => collapse?.expand(id), sceneOrder }
    );

    const stateOf = (s: ScenarioSection) => {
        const state = sectionDone(s, isHero, progress?.played);

        return {
            ...state,
            collapsed: !!collapse && state.done && !collapse.isExpanded(s.id),
        };
    };

    const tour = tourAnchors(sections, {
        section: (s) => !stateOf(s).collapsed,
        bindings: !!play,
        notes: (rowId) => reader.notes && !closedNotes.has(rowId),
    });

    const boundAt = (on: 'section' | 'row', id: string) =>
        tour.bindings?.on === on && tour.bindings.id === id;

    return (
        <>
            {(page.subtitle || legend.length > 0) && (
                <header className="title">
                    {page.subtitle && <p>{page.subtitle}</p>}
                    <ScenarioLegend legend={legend} />
                </header>
            )}
            <main>
                {sections.map((s, si) => {
                    const state = stateOf(s);

                    return (
                        <PageSection
                            key={s.id}
                            section={s}
                            number={
                                sceneOrder !== null
                                    ? sectionNumber(sceneOrder, si)
                                    : null
                            }
                            state={state}
                            onExpand={() => collapse?.expand(s.id)}
                            tour={tour.section === s.id}
                            parts={{
                                played: progress && (
                                    <PlayedButton
                                        section={s}
                                        isHero={isHero}
                                        state={state}
                                        progress={progress}
                                    />
                                ),
                                nav: si === activeIndex && ids.length > 1 && (
                                    <SectionNav
                                        order={sceneOrder}
                                        index={si}
                                        ids={ids}
                                        onGo={jumpTo}
                                        className="sd-secnav--head"
                                    />
                                ),
                                bindings: play && (
                                    <SectionBindings
                                        campaignId={campaignId}
                                        section={s}
                                        play={play}
                                        tour={boundAt('section', s.id)}
                                    />
                                ),
                            }}
                        >
                            {s.rows.map((r) => (
                                <PageRow
                                    key={r.id}
                                    campaignId={campaignId}
                                    row={r}
                                    play={play}
                                    notes={{
                                        closed: closedNotes.has(r.id),
                                        onToggle: () => toggleNotes(r.id),
                                    }}
                                    tour={{
                                        bindings: boundAt('row', r.id),
                                        notes: tour.notesRow === r.id,
                                    }}
                                />
                            ))}
                        </PageSection>
                    );
                })}
            </main>
        </>
    );
}
