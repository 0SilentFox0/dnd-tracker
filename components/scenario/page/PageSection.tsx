'use client';

import type { ReactNode } from 'react';

import { SectionIcon } from '../chips/SectionIcon';
import { SectionTrackChip } from '../chips/SectionTrackChip';
import { MarkerPlay } from '../play/RowPlayControls';

import { HudButton } from '@/components/hud';
import { BadgeFrame, StarDivider } from '@/components/scenario/desk/ornaments';
import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { cn } from '@/lib/utils';
import { sectionIcon } from '@/lib/utils/scenario/sections/section-icon';
import type { ScenarioSection } from '@/types/campaign/scenario';

export function SectionBindings({
    campaignId,
    section: s,
    play,
    tour,
}: {
    campaignId: string;
    section: ScenarioSection;
    play: ScenarioPlay;
    tour: boolean;
}) {
    if (!s.marker && !s.trackId) return null;

    return (
        <div
            className="sb-play sans"
            data-tour={tour ? 'scenario.bindings' : undefined}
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
                    onPlay={() => play.playSectionTrack(s)}
                    disabled={play.pending}
                />
            )}
        </div>
    );
}

/** A section of the reading view: a played one folds into a line, its rows stay in the DOM for print. */
export function PageSection({
    section: s,
    number,
    state: { done, collapsed },
    onExpand,
    tour,
    parts,
    children,
}: {
    section: ScenarioSection;
    number: string | null;
    state: { done: boolean; collapsed: boolean };
    onExpand: () => void;
    tour: boolean;
    parts: { played: ReactNode; nav: ReactNode; bindings: ReactNode };
    children: ReactNode;
}) {
    const icon = sectionIcon(s);

    return (
        <section
            id={`sec-${s.id}`}
            className={cn(done && 'is-played', collapsed && 'is-collapsed')}
        >
            {collapsed && (
                <div className="sb-sec-collapsed">
                    <HudButton
                        type="button"
                        className="sb-sec-expand"
                        aria-expanded={false}
                        onClick={onExpand}
                    >
                        <span aria-hidden>✓</span>
                        <SectionIcon name={icon} className="sb-sec-icon" />
                        <span>{s.title}</span>
                        <span aria-hidden>▸</span>
                    </HudButton>
                    {parts.played}
                </div>
            )}
            <div
                className="sb-sec-head"
                data-tour={tour ? 'scenario.section' : undefined}
            >
                <span className="sd-badge sd-badge--sm">
                    <BadgeFrame />
                    <SectionIcon name={icon} className="sb-sec-icon relative" />
                    {number !== null && <span>{number}</span>}
                </span>
                <h2>{s.title}</h2>
                <StarDivider />
                {parts.nav}
                {!collapsed && parts.played}
                {!collapsed && parts.bindings}
            </div>
            <div
                className="sb-rows"
                // not `hidden`: preflight's !important would beat the print override
                data-collapsed={collapsed || undefined}
            >
                {children}
            </div>
        </section>
    );
}
