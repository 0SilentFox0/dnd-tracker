// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SessionSummaryView } from '../SessionSummaryView';

import type { SessionDetail, SessionSummary } from '@/types/campaign/sessions';

afterEach(cleanup);

const empty = <T,>(): { items: T[]; more: number } => ({ items: [], more: 0 });

const summary = (over: Partial<SessionSummary> = {}): SessionSummary => ({
    v: 1,
    durationMin: 90,
    headline: {
        battles: 0,
        victories: 0,
        downed: 0,
        crits: 0,
        levelUps: 0,
        loot: 0,
        legs: 0,
        questsCompleted: 0,
        scenes: 0,
    },
    battles: empty(),
    heroes: empty(),
    travel: { legs: 0, rests: 0, places: [] },
    quests: empty(),
    scenes: empty(),
    ...over,
});

const detail = (value: SessionSummary | null): SessionDetail => ({
    id: 's1',
    name: 'Session 1',
    startedAt: '2026-12-17T10:00:00Z',
    endedAt: '2026-12-17T11:30:00Z',
    endReason: 'dm',
    summary: value,
});

describe('SessionSummaryView', () => {
    it('shows a fallback when the summary is missing', () => {
        render(<SessionSummaryView detail={detail(null)} />);

        expect(screen.getByText('session.detail.unavailable')).toBeTruthy();
    });

    it('hides empty sections', () => {
        render(<SessionSummaryView detail={detail(summary())} />);

        expect(screen.queryByRole('heading')).toBeNull();
    });

    it('renders the DM-only mark on hidden quests', () => {
        render(
            <SessionSummaryView
                detail={detail(
                    summary({
                        quests: {
                            items: [
                                {
                                    id: 'q1',
                                    title: 'Secret plot',
                                    completed: false,
                                    objectivesDone: [],
                                    dmOnly: true,
                                },
                                {
                                    id: 'q2',
                                    title: 'Open plot',
                                    completed: true,
                                    objectivesDone: [],
                                    dmOnly: false,
                                },
                            ],
                            more: 0,
                        },
                    })
                )}
            />
        );

        expect(screen.getByText('session.detail.sections.quests')).toBeTruthy();
        expect(screen.getAllByText('session.detail.dmOnly')).toHaveLength(1);
        expect(
            screen.queryByText('session.detail.sections.battles')
        ).toBeNull();
    });
});
