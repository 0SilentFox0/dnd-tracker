'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import { ScenarioLegend } from '../book/ScenarioLegend';
import { SectionIcon } from '../chips/SectionIcon';
import { SectionTrackChip } from '../chips/SectionTrackChip';
import { MarkerPlay, RowPlayControls } from '../play/RowPlayControls';
import { ScenarioRichText } from './ScenarioRichText';

import { HudButton } from '@/components/hud';
import { BadgeFrame, StarDivider } from '@/components/scenario/desk/ornaments';
import { SectionNav } from '@/components/scenario/desk/SectionNav';
import {
    type ScenarioPlay,
    type SectionCollapse,
    useReaderPrefs,
} from '@/lib/hooks/scenario';
import { cn } from '@/lib/utils';
import { isDocEmpty } from '@/lib/utils/scenario/doc';
import { sectionNumber } from '@/lib/utils/scenario/numbering';
import { rowSlideState } from '@/lib/utils/scenario/play';
import { type PlayedLookup, sectionDone } from '@/lib/utils/scenario/reveal';
import { sectionIcon } from '@/lib/utils/scenario/section-icon';
import { scrollToSection } from '@/lib/utils/scenario/section-scroll';
import type { ScenarioPage } from '@/types/scenario';

type Progress = {
    onPlayed: (sectionId: string, played: boolean) => void;
    onRevealed: (sectionId: string, revealed: boolean) => void;
    pending: boolean;
    played?: PlayedLookup;
};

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
    const t = useTranslations('scenario.page');

    const td = useTranslations('scenarioDesk');

    const labels = { readAloud: td('readAloud'), secret: td('secret.hint') };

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

    const ids = page.content.sections.map((s) => s.id);

    const activeIndex = Math.max(ids.indexOf(activeSection ?? ''), 0);

    const goTo = (id: string) => {
        collapse?.expand(id);
        scrollToSection(id);
    };

    let bindingsId: string | undefined;

    let notesId: string | undefined;

    let sectionId: string | undefined;

    for (const s of page.content.sections) {
        if (
            !!collapse &&
            sectionDone(s, isHero, progress?.played).done &&
            !collapse.isExpanded(s.id)
        )
            continue;

        sectionId ??= s.id;

        if (!bindingsId && play && (s.marker || s.trackId))
            bindingsId = `s-${s.id}`;

        for (const r of s.rows) {
            if (!bindingsId && play && (r.slide || r.battleId || r.marker))
                bindingsId = `r-${r.id}`;

            // the tour must not point at notes hidden by the reader
            if (
                !notesId &&
                reader.notes &&
                !closedNotes.has(r.id) &&
                !isDocEmpty(r.notes)
            )
                notesId = r.id;
        }
    }

    return (
        <>
            {(page.subtitle || page.content.legend.length > 0) && (
                <header className="title">
                    {page.subtitle && <p>{page.subtitle}</p>}
                    <ScenarioLegend legend={page.content.legend} />
                </header>
            )}
            <main>
                {page.content.sections.map((s, si) => {
                    const { done, byPlay } = sectionDone(
                        s,
                        isHero,
                        progress?.played
                    );

                    const collapsed =
                        !!collapse && done && !collapse.isExpanded(s.id);

                    const icon = sectionIcon(s);

                    const playedButton = progress && (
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
                            {isHero
                                ? byPlay
                                    ? t('revealedAfterSection')
                                    : done
                                      ? t('revealed')
                                      : t('reveal')
                                : done
                                  ? t('playedDone')
                                  : t('played')}
                        </HudButton>
                    );

                    return (
                        <section
                            key={s.id}
                            id={`sec-${s.id}`}
                            className={cn(
                                done && 'is-played',
                                collapsed && 'is-collapsed'
                            )}
                        >
                            {collapsed && (
                                <div className="sb-sec-collapsed">
                                    <HudButton
                                        type="button"
                                        className="sb-sec-expand"
                                        aria-expanded={false}
                                        onClick={() => collapse?.expand(s.id)}
                                    >
                                        <span aria-hidden>✓</span>
                                        <SectionIcon
                                            name={icon}
                                            className="sb-sec-icon"
                                        />
                                        <span>{s.title}</span>
                                        <span aria-hidden>▸</span>
                                    </HudButton>
                                    {playedButton}
                                </div>
                            )}
                            <div
                                className="sb-sec-head"
                                data-tour={
                                    sectionId === s.id
                                        ? 'scenario.section'
                                        : undefined
                                }
                            >
                                <span className="sd-badge sd-badge--sm">
                                    <BadgeFrame />
                                    <SectionIcon
                                        name={icon}
                                        className="sb-sec-icon relative"
                                    />
                                    {sceneOrder !== null && (
                                        <span>
                                            {sectionNumber(sceneOrder, si)}
                                        </span>
                                    )}
                                </span>
                                <h2>{s.title}</h2>
                                <StarDivider />
                                {si === activeIndex && ids.length > 1 && (
                                    <SectionNav
                                        order={sceneOrder}
                                        index={si}
                                        ids={ids}
                                        onGo={goTo}
                                        className="sd-secnav--head"
                                    />
                                )}
                                {!collapsed && playedButton}
                                {play &&
                                    (s.marker || s.trackId) &&
                                    !collapsed && (
                                        <div
                                            className="sb-play sans"
                                            data-tour={
                                                bindingsId === `s-${s.id}`
                                                    ? 'scenario.bindings'
                                                    : undefined
                                            }
                                        >
                                            {s.marker && (
                                                <MarkerPlay
                                                    campaignId={campaignId}
                                                    marker={s.marker}
                                                    play={play}
                                                />
                                            )}
                                            {s.trackId && (
                                                <SectionTrackChip
                                                    campaignId={campaignId}
                                                    trackId={s.trackId}
                                                    onPlay={() =>
                                                        play.playSectionTrack(s)
                                                    }
                                                    disabled={play.pending}
                                                />
                                            )}
                                        </div>
                                    )}
                            </div>
                            <div
                                className="sb-rows"
                                // not `hidden`: preflight's !important would beat the print override
                                data-collapsed={collapsed || undefined}
                            >
                                {s.rows.map((r) => {
                                    const slideState = play
                                        ? rowSlideState(r, play.lookup)
                                        : null;

                                    const clickable =
                                        slideState?.kind === 'ready';

                                    return (
                                        <div
                                            key={r.id}
                                            id={`row-${r.id}`}
                                            className={cn(
                                                'row',
                                                clickable && 'is-slide',
                                                slideState?.kind === 'ready' &&
                                                    slideState.current &&
                                                    'is-current sd-current'
                                            )}
                                            title={
                                                clickable
                                                    ? t('doubleClickSlide')
                                                    : undefined
                                            }
                                            onDoubleClick={
                                                clickable
                                                    ? (e) => {
                                                          if (
                                                              (
                                                                  e.target as HTMLElement
                                                              ).closest(
                                                                  'a, button'
                                                              )
                                                          )
                                                              return;

                                                          window
                                                              .getSelection()
                                                              ?.removeAllRanges();
                                                          play?.showSlide(r);
                                                      }
                                                    : undefined
                                            }
                                        >
                                            <div className="story">
                                                {play && (
                                                    <RowPlayControls
                                                        campaignId={campaignId}
                                                        row={r}
                                                        play={play}
                                                        data-tour={
                                                            bindingsId ===
                                                            `r-${r.id}`
                                                                ? 'scenario.bindings'
                                                                : undefined
                                                        }
                                                    />
                                                )}
                                                <ScenarioRichText
                                                    doc={r.story}
                                                    campaignId={campaignId}
                                                    linkMentions
                                                    ornate
                                                    labels={labels}
                                                />
                                            </div>
                                            {!isDocEmpty(r.notes) && (
                                                <HudButton
                                                    type="button"
                                                    className="sb-notes-toggle sans"
                                                    aria-expanded={
                                                        !closedNotes.has(r.id)
                                                    }
                                                    aria-controls={`notes-${r.id}`}
                                                    onClick={() =>
                                                        toggleNotes(r.id)
                                                    }
                                                >
                                                    <ChevronDown
                                                        className="size-4"
                                                        aria-hidden
                                                    />
                                                    {td('reader.notes')}
                                                </HudButton>
                                            )}
                                            <div
                                                id={`notes-${r.id}`}
                                                className="notes"
                                                data-collapsed={
                                                    closedNotes.has(r.id) ||
                                                    undefined
                                                }
                                                data-tour={
                                                    notesId === r.id
                                                        ? 'scenario.notes'
                                                        : undefined
                                                }
                                            >
                                                {!isDocEmpty(r.notes) && (
                                                    <ScenarioRichText
                                                        doc={r.notes}
                                                        campaignId={campaignId}
                                                        linkMentions
                                                        ornate
                                                        labels={labels}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}
            </main>
        </>
    );
}
