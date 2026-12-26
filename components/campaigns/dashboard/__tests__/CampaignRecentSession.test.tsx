// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CampaignRecentSession } from '../CampaignRecentSession';

import type { DmDashboardData } from '@/types/campaign/campaigns';

afterEach(cleanup);

const scene: NonNullable<DmDashboardData['latestSession']> = {
    id: 'p1',
    title: 'The old bridge',
    subtitle: null,
    playedAt: null,
    lastChapter: null,
    nextChapter: null,
};

const gameSession: NonNullable<DmDashboardData['lastGameSession']> = {
    id: 'gs1',
    name: 'Session 3',
    startedAt: '2026-12-01T18:00:00.000Z',
    endedAt: '2026-12-01T21:30:00.000Z',
    headline: {
        battles: 2,
        victories: 1,
        downed: 0,
        crits: 0,
        levelUps: 3,
        loot: 0,
        legs: 0,
        questsCompleted: 1,
        scenes: 0,
    },
};

describe('CampaignRecentSession', () => {
    it('falls back to the scene when no game session ended', () => {
        render(<CampaignRecentSession campaignId="c1" session={scene} />);

        expect(screen.getByText('The old bridge')).toBeTruthy();
        expect(screen.queryByTestId('last-game-session')).toBeNull();
    });

    it('shows the empty state with nothing at all', () => {
        render(<CampaignRecentSession campaignId="c1" session={null} />);

        expect(screen.getByText('dashboard.recentSession.empty')).toBeTruthy();
    });

    it('shows counters and a link to the detail page', () => {
        render(
            <CampaignRecentSession
                campaignId="c1"
                session={scene}
                gameSession={gameSession}
            />
        );

        const link = screen.getByRole('link', { name: 'Session 3' });

        expect(link.getAttribute('href')).toBe('/campaigns/c1/dm/sessions/gs1');
        expect(screen.getByText('session.card.battles')).toBeTruthy();
        expect(screen.getByText('session.card.levelUps')).toBeTruthy();
        expect(screen.getByText('session.card.quests')).toBeTruthy();
        expect(screen.queryByText('session.card.downed')).toBeNull();
        expect(screen.getByText('The old bridge')).toBeTruthy();
    });
});
