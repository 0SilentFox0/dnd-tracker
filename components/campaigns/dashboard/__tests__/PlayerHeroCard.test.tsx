// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { PlayerHeroCard } from '@/components/campaigns/dashboard/PlayerHeroCard';
import { CharacterStatus } from '@/lib/constants/characters';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import type { DashboardHero, PlayerDashboardData } from '@/types/campaign/campaigns';

const mocks = vi.hoisted(() => ({ system: vi.fn() }));

vi.mock('@/lib/hooks/systems', () => ({ useRuleSystem: mocks.system }));
vi.mock('@/components/character-profile/summary/HeroSummary', () => ({
    HeroSummary: (p: { inBattle: boolean }) => (
        <div data-testid="summary" data-in-battle={String(p.inBattle)} />
    ),
}));

afterEach(cleanup);

const withSystem = (key?: 'dnd5e' | 'wfrp') =>
    mocks.system.mockReturnValue(
        key
            ? { key, system: RULE_SYSTEM_REGISTRY[key], ready: true }
            : { key: undefined, system: undefined, ready: false }
    );

beforeEach(() => withSystem('dnd5e'));

const hero: DashboardHero = {
    id: 'h1',
    name: 'Зехір',
    level: 3,
    race: 'Ельф',
    class: 'Маг',
    avatar: null,
    armorClass: 14,
    speed: 30,
    figures: [],
    status: CharacterStatus.ACTIVE,
    reviewNote: null,
    seenLevel: 3,
};

const data = (
    over: Partial<DashboardHero> = {},
    activeBattle: PlayerDashboardData['activeBattle'] = null
): PlayerDashboardData => ({
    hero: { ...hero, ...over },
    activeBattle,
    worldMap: null,
});

describe('PlayerHeroCard', () => {
    it('offers creation when there is no hero', () => {
        render(
            <PlayerHeroCard
                campaignId="c1"
                data={{ hero: null, activeBattle: null, worldMap: null }}
            />
        );

        expect(
            screen
                .getByRole('link', { name: 'dashboard.hero.create' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/character');
    });

    it('hides the class in wfrp and while rules load', () => {
        withSystem('wfrp');
        render(<PlayerHeroCard campaignId="c1" data={data()} />);
        expect(screen.getByText('Ельф')).toBeTruthy();
        cleanup();
        withSystem();
        render(<PlayerHeroCard campaignId="c1" data={data()} />);
        expect(screen.getByText('Ельф')).toBeTruthy();
    });

    it('shows hero stats and the initial fallback without avatar', () => {
        render(<PlayerHeroCard campaignId="c1" data={data()} />);

        expect(screen.getByText('З')).toBeTruthy();
        expect(screen.getByText('Ельф · Маг')).toBeTruthy();
        expect(
            screen.getByText(
                'dashboard.hero.level {"value":3} · dashboard.hero.armorClass {"value":14} · dashboard.hero.speed {"value":30}'
            )
        ).toBeTruthy();
        expect(screen.queryByText('dashboard.hero.open')).toBeNull();
        expect(screen.queryByText('dashboard.hero.toBattle')).toBeNull();
        expect(screen.getByTestId('summary').dataset.inBattle).toBe('false');
    });

    it('shows wounds and Move, no level, AC or new-level pill for a wfrp hero', () => {
        withSystem('wfrp');

        const { container } = render(
            <PlayerHeroCard
                campaignId="c1"
                data={data(
                    {
                        level: null,
                        armorClass: null,
                        speed: null,
                        seenLevel: 0,
                        figures: [
                            {
                                label: textRef('gameTerms.stats.wounds'),
                                value: 14,
                            },
                            { label: textRef('gameTerms.stats.move'), value: 4 },
                        ],
                    },
                    { battleId: 'b1', hp: { current: 5, max: 14, temp: 0 } }
                )}
            />
        );

        expect(
            screen.getByText('gameTerms.stats.wounds 14 · gameTerms.stats.move 4')
        ).toBeTruthy();
        expect(
            screen.getByRole('meter', { name: 'gameTerms.stats.wounds' })
        ).toBeTruthy();
        expect(container.textContent).not.toMatch(
            /hero\.(level|armorClass|speed|newLevel)|\bHP\b|null/
        );
    });

    it('avatar and name link to the hero page', () => {
        render(<PlayerHeroCard campaignId="c1" data={data()} />);

        const links = screen
            .getAllByRole('link')
            .filter(
                (l) => l.getAttribute('href') === '/campaigns/c1/character'
            );

        expect(links).toHaveLength(2);
        expect(screen.getAllByRole('link', { name: 'Зехір' })).toHaveLength(2);
    });

    it('empty avatar string falls back to the initial', () => {
        render(<PlayerHeroCard campaignId="c1" data={data({ avatar: '' })} />);

        expect(screen.getByText('З')).toBeTruthy();
    });

    it('pending without note is awaiting approval', () => {
        render(
            <PlayerHeroCard
                campaignId="c1"
                data={data({ status: CharacterStatus.PENDING })}
            />
        );

        expect(screen.getByText('dashboard.hero.pending')).toBeTruthy();
        expect(screen.queryByText('dashboard.hero.returned')).toBeNull();
    });

    it('pending with note is returned by the DM with the note', () => {
        render(
            <PlayerHeroCard
                campaignId="c1"
                data={data({
                    status: CharacterStatus.PENDING,
                    reviewNote: 'Додай біографію',
                })}
            />
        );

        expect(screen.getByText('dashboard.hero.returned')).toBeTruthy();
        expect(screen.getByText('Додай біографію')).toBeTruthy();
        expect(screen.queryByText('dashboard.hero.pending')).toBeNull();
    });

    it('flags a new level', () => {
        render(
            <PlayerHeroCard
                campaignId="c1"
                data={data({ seenLevel: 2, level: 3 })}
            />
        );

        expect(screen.getByText('dashboard.hero.newLevel')).toBeTruthy();
    });

    it('shows HP and battle link when in an active battle', () => {
        render(
            <PlayerHeroCard
                campaignId="c1"
                data={data(
                    {},
                    { battleId: 'b1', hp: { current: 23, max: 40, temp: 5 } }
                )}
            />
        );

        expect(screen.getByText(/23\/40/)).toBeTruthy();
        expect(screen.getByText(/\+5/)).toBeTruthy();
        expect(
            screen
                .getByRole('link', { name: 'dashboard.hero.toBattle' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/battles/b1');
    });
});
